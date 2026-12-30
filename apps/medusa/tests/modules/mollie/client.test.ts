import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { captureError } from '@minomarkt/observability/logger';
import { Locale } from '@minomarkt/shared/values/locale';
import { PayMethod } from '@minomarkt/shared/values/order';
import { PageAction } from '@minomarkt/tests/fakes/mollie/page';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import {
    PaymentChoice,
    RefundAnswer,
} from '@minomarkt/tests/fakes/mollie/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    closePayment,
    createPayment,
    findPayment,
    MollieResult,
    readAvailableMethods,
    readChargeback,
    readChargebacksSince,
    readPayment,
    readPaymentsSince,
    readRefund,
    readRefundsSince,
    refundPayment,
} from '~/modules/mollie/client';
import { payKey, refundKey, returnKey } from '~/modules/mollie/schemas';

const HAL = 'application/hal+json';
const HOUR = 3_600_000;
const LINK = { href: 'https://mollie.example.test/', type: HAL };
const LONG_AGO = new Date(0);
const SHOP = 'http://127.0.0.1:1';
const LONGEST_ANSWER_MS = 10_000;
const SHORT_WAIT_MS = 250;

const { place, readKey } = vi.hoisted(() => {
    const place: { MOLLIE_API_ENDPOINT?: string } = {};
    return {
        place,
        readKey: vi.fn(),
    };
});

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: SHOP, ...place }),
}));

vi.mock('~/modules/system/settings/read', () => ({ readKey }));

let folder: string;
let passed: number;
let mollie: ReturnType<typeof startMollie>;

function giveUpSooner() {
    const giveUpAfter = AbortSignal.timeout.bind(AbortSignal);
    return vi
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => giveUpAfter(SHORT_WAIT_MS));
}

beforeEach(() => {
    vi.mocked(captureError).mockClear();
    folder = mkdtempSync(path.join(tmpdir(), 'mollie-client-'));
    passed = 0;
    mollie = startMollie({
        port: 0,
        file: path.join(folder, 'state.json'),
        now: () => new Date(Date.now() + passed),
    });
    place.MOLLIE_API_ENDPOINT = mollie.address;
    readKey.mockResolvedValue({ ok: true, value: 'test_invented' });
    vi.stubEnv('SHOP_MODE', 'local');
});

afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await mollie.stop();
    rmSync(folder, { recursive: true });
});

function valueOf<Value>(
    answer: { result: 'done'; value: Value } | { result: string },
): Value {
    if (!('value' in answer)) {
        throw new Error(`Mollie answered ${answer.result}`);
    }
    return answer.value;
}

function pay(
    attemptId = 'molpay_1',
    method: PayMethod = PayMethod.Ideal,
    cardToken: string | null = null,
) {
    return createPayment({
        attemptId,
        orderId: 'order_1',
        orderNumber: '1001',
        amountCents: 2500,
        language: Locale.Dutch,
        returnAddress: `${SHOP}/bestelling`,
        method,
        cardToken,
    });
}

function press(address: string, fields: Record<string, string>) {
    return fetch(`${mollie.address}${address}`, {
        method: 'POST',
        body: new URLSearchParams(fields),
        redirect: 'manual',
    });
}

function act(id: string, fields: Record<string, string>) {
    return press(`/pay/${id}/actions`, fields);
}

async function paid(attemptId?: string): Promise<string> {
    const { id } = valueOf(await pay(attemptId));
    await press(`/pay/${id}`, { choice: PaymentChoice.Paid });
    return id;
}

function hal(body: unknown, status = 200): Response {
    return Response.json(body, {
        status,
        headers: { 'content-type': HAL },
    });
}

function answerWith(make: (request: Request) => Promise<Response> | Response) {
    const requests: Request[] = [];
    const server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch: (request) => {
            requests.push(request);
            return make(request);
        },
    });
    place.MOLLIE_API_ENDPOINT = `http://127.0.0.1:${server.port}`;
    return { requests, stop: () => server.stop(true) };
}

describe('keys', () => {
    it('marks every key as ours', () => {
        expect(payKey('molpay_1')).toBe('mino-pay:molpay_1');
        expect(refundKey('refrec_1')).toBe('mino-refund:refrec_1');
        expect(returnKey('molpay_1', 2)).toBe('mino-return:molpay_1:2');
    });
});

describe('live availability', () => {
    it('never sends a test key for a live check', async () => {
        const server = answerWith(() => new Response(null, { status: 500 }));
        try {
            expect(await readAvailableMethods([2500])).toBeNull();
            expect(server.requests).toHaveLength(0);
        } finally {
            await server.stop();
        }
    });
});

describe('a payment', () => {
    it('is made with our ids and an address to pay', async () => {
        const payment = valueOf(await pay());

        expect(payment).toMatchObject({
            amountCents: 2500,
            currency: 'EUR',
            metadata: {
                key: 'mino-pay:molpay_1',
                orderId: 'order_1',
                attemptId: 'molpay_1',
            },
            method: PayMethod.Ideal,
            status: 'open',
        });
        expect(payment.payAddress).toContain(payment.id);
    });

    it('is made once for one attempt', async () => {
        const first = valueOf(await pay());

        expect(valueOf(await pay()).id).toBe(first.id);
        expect(valueOf(await pay('molpay_2')).id).not.toBe(first.id);
    });

    it('is found by its attempt', async () => {
        const { id } = valueOf(await pay());

        expect(valueOf(await findPayment('molpay_1', new Date())).id).toBe(id);
        expect(await findPayment('molpay_9', new Date())).toMatchObject({
            result: MollieResult.NotFound,
        });
    });

    it('cannot be closed when it is iDEAL', async () => {
        const { id } = valueOf(await pay());

        expect(await closePayment(id)).toMatchObject({
            result: MollieResult.Refused,
        });
    });

    it('can be closed until it is paid', async () => {
        const open = valueOf(await pay('molpay_1', PayMethod.ApplePay));
        const done = await paid('molpay_2');

        expect(valueOf(await closePayment(open.id)).status).toBe('canceled');
        expect(await closePayment(done)).toMatchObject({
            result: MollieResult.Refused,
        });
    });

    it('is unknown for a number that does not exist or is no number', async () => {
        for (const id of ['tr_nothing', '../refunds', '']) {
            expect(await readPayment(id)).toMatchObject({
                result: MollieResult.NotFound,
            });
        }
    });

    it('reads legacy payments without trusting metadata', async () => {
        const server = answerWith(() =>
            hal({
                resource: 'payment',
                id: 'tr_old',
                status: 'paid',
                amount: { currency: 'EUR', value: '12.45' },
                method: 'banktransfer',
                metadata: { order_id: 7 },
                createdAt: '2027-01-09T13:00:00+01:00',
                paidAt: '2027-01-09T12:01:00+00:00',
                _links: {},
            }),
        );

        expect(valueOf(await readPayment('tr_old'))).toEqual({
            id: 'tr_old',
            status: 'paid',
            amountCents: 1245,
            currency: 'EUR',
            method: null,
            metadata: { key: '', orderId: '', attemptId: '' },
            payAddress: null,
            createdAt: '2027-01-09T12:00:00.000Z',
            paidAt: '2027-01-09T12:01:00.000Z',
            endedAt: null,
        });
        await server.stop();
    });
});

describe('what is sent', () => {
    it('keeps the return but omits an unreachable test webhook', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        const bodies: unknown[] = [];
        const server = answerWith(async (request) => {
            bodies.push(await request.json());
            return new Response(null, { status: 422 });
        });
        try {
            await pay();
            expect(bodies[0]).toHaveProperty(
                'redirectUrl',
                `${SHOP}/bestelling`,
            );
            expect(bodies[0]).not.toHaveProperty('webhookUrl');
        } finally {
            await server.stop();
        }
    });

    it('holds no more than the plan allows', async () => {
        const bodies: unknown[] = [];
        const keys: (string | null)[] = [];
        const server = answerWith(async (request) => {
            bodies.push(await request.json());
            keys.push(request.headers.get('idempotency-key'));
            return new Response(null, { status: 422 });
        });
        await createPayment({
            attemptId: 'molpay_1',
            orderId: 'order_1',
            orderNumber: '1001',
            amountCents: 1245,
            language: Locale.Dutch,
            returnAddress: `${SHOP}/bestelling`,
            method: PayMethod.CreditCard,
            cardToken: 'tkn_invented',
        });

        expect(keys).toEqual(['mino-pay:molpay_1']);
        expect(bodies[0]).toEqual({
            amount: { currency: 'EUR', value: '12.45' },
            cardToken: 'tkn_invented',
            description: 'Bestelling 1001',
            locale: 'nl_NL',
            metadata: {
                key: 'mino-pay:molpay_1',
                orderId: 'order_1',
                attemptId: 'molpay_1',
            },
            method: 'creditcard',
            redirectUrl: `${SHOP}/bestelling`,
            webhookUrl: `${SHOP}/api/webhooks/mollie`,
        });
        await server.stop();
    });

    it.each([
        [PayMethod.Ideal, PayMethod.Ideal],
        [PayMethod.Bancontact, PayMethod.Bancontact],
        [PayMethod.PayPal, PayMethod.PayPal],
        [PayMethod.GooglePay, PayMethod.CreditCard],
        [PayMethod.ApplePay, PayMethod.ApplePay],
    ] as const)('opens %s without a card token', async (chosen, method) => {
        const href = `https://${chosen}.example.test/pay?flow=abc`;
        const bodies: unknown[] = [];
        const server = answerWith(async (request) => {
            bodies.push(await request.json());
            return hal(
                {
                    resource: 'payment',
                    id: 'tr_wallet',
                    amount: { currency: 'EUR', value: '25.00' },
                    createdAt: '2027-01-09T12:00:00Z',
                    method,
                    status: 'open',
                    metadata: null,
                    _links: { checkout: { ...LINK, href } },
                },
                201,
            );
        });
        try {
            const answer = await pay('molpay_1', chosen, 'tkn_invented');
            expect(valueOf(answer).payAddress).toBe(href);
            expect(bodies[0]).toMatchObject({ method });
            expect(bodies[0]).not.toHaveProperty('cardToken');
        } finally {
            await server.stop();
        }
    });
});

describe('a refund', () => {
    it('is sent once for one key', async () => {
        const paymentId = await paid();
        const refund = { paymentId, key: refundKey('1'), amountCents: 500 };
        const first = valueOf(await refundPayment(refund));
        passed = 2 * HOUR;

        expect(first).toMatchObject({ amountCents: 500, key: refund.key });
        expect(valueOf(await refundPayment(refund)).id).toBe(first.id);
        expect(valueOf(await readRefundsSince(LONG_AGO))).toHaveLength(1);
        expect(valueOf(await readRefund(paymentId, first.id)).id).toBe(
            first.id,
        );
    });

    it('waits when the same amount went back within the hour', async () => {
        const paymentId = await paid();
        const second = { paymentId, key: refundKey('2'), amountCents: 500 };
        await refundPayment({ ...second, key: refundKey('1') });

        expect(await refundPayment(second)).toMatchObject({
            result: MollieResult.Waiting,
        });

        passed = HOUR + 60_000;
        expect(await refundPayment(second)).toMatchObject({
            result: MollieResult.Done,
        });
    });

    it('is refused when Mollie refuses it', async () => {
        const paymentId = await paid();
        await act(paymentId, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.Refuse,
        });

        expect(
            await refundPayment({
                paymentId,
                key: refundKey('1'),
                amountCents: 500,
            }),
        ).toMatchObject({ result: MollieResult.Refused });
    });

    it('is accepted when Mollie queues it', async () => {
        const paymentId = await paid();
        await act(paymentId, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.Queue,
        });
        const answer = await refundPayment({
            paymentId,
            key: refundKey('1'),
            amountCents: 500,
        });

        expect(valueOf(answer).status).toBe('queued');
    });

    it('is not sent again after it failed', async () => {
        const paymentId = await paid();
        const refund = { paymentId, key: refundKey('1'), amountCents: 500 };
        const { id } = valueOf(await refundPayment(refund));
        await act(paymentId, { action: PageAction.FailRefund, id });

        expect(await refundPayment(refund)).toMatchObject({
            result: MollieResult.Refused,
        });
        expect(valueOf(await readRefundsSince(LONG_AGO))).toHaveLength(1);
    });

    it('without an answer is found the next time', async () => {
        const paymentId = await paid();
        const refund = { paymentId, key: refundKey('1'), amountCents: 500 };
        await act(paymentId, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.NoAnswer,
        });
        const limit = giveUpSooner();

        expect(await refundPayment(refund)).toMatchObject({
            result: MollieResult.NoAnswer,
        });
        expect(valueOf(await refundPayment(refund)).key).toBe(refund.key);
        expect(valueOf(await readRefundsSince(LONG_AGO))).toHaveLength(1);
        expect(limit).toHaveBeenCalledWith(LONGEST_ANSWER_MS);
    });

    it('with a key of Medusa itself never reaches Mollie', async () => {
        const server = answerWith(() => new Response(null, { status: 500 }));

        expect(
            await refundPayment({
                paymentId: 'tr_1',
                key: 'ref_01',
                amountCents: 500,
            }),
        ).toMatchObject({ result: MollieResult.Refused });
        expect(server.requests).toHaveLength(0);
        await server.stop();
    });

    it('is not sent when the earlier refunds cannot be read', async () => {
        const server = answerWith(() => new Response('{}', { status: 503 }));

        expect(
            await refundPayment({
                paymentId: 'tr_1',
                key: refundKey('1'),
                amountCents: 500,
            }),
        ).toMatchObject({ result: MollieResult.NoAnswer });
        expect(server.requests.map(({ method }) => method)).toEqual(['GET']);
        await server.stop();
    });
});

describe('lists', () => {
    it('read back to a moment', async () => {
        const paymentId = await paid();
        await refundPayment({
            paymentId,
            key: refundKey('1'),
            amountCents: 500,
        });
        passed = 3 * HOUR;
        await refundPayment({
            paymentId,
            key: refundKey('2'),
            amountCents: 600,
        });
        const since = new Date(Date.now() + HOUR);

        expect(
            valueOf(await readRefundsSince(since)).map(({ key }) => key),
        ).toEqual([refundKey('2')]);
        expect(valueOf(await readRefundsSince(LONG_AGO))).toHaveLength(2);
    });

    it('show a chargeback and its reversal', async () => {
        const paymentId = await paid();
        await act(paymentId, {
            action: PageAction.ChargeBack,
            amount: '10,00',
        });
        const [chargeback] = valueOf(await readChargebacksSince(LONG_AGO));
        const id = chargeback?.id ?? '';

        expect(chargeback).toMatchObject({
            amountCents: 1000,
            paymentId,
            reversedAt: null,
        });

        await act(paymentId, { action: PageAction.ReverseChargeback, id });
        expect(
            valueOf(await readChargeback(paymentId, id)).reversedAt,
        ).not.toBeNull();
    });

    it('follow every page', async () => {
        const row = (id: string) => ({
            resource: 'refund',
            id,
            mode: 'test',
            description: '',
            paymentId: 'tr_1',
            status: 'refunded',
            amount: { currency: 'EUR', value: '1.00' },
            metadata: null,
            createdAt: '2027-01-09T12:00:00+00:00',
            _links: { self: LINK, payment: LINK },
        });
        const server = answerWith((request) => {
            const isSecond = new URL(request.url).searchParams.has('from');
            return hal({
                count: 1,
                _embedded: { refunds: [row(isSecond ? 're_1' : 're_2')] },
                _links: {
                    self: LINK,
                    previous: null,
                    next: isSecond
                        ? null
                        : { href: `${request.url}&from=re_1`, type: HAL },
                    documentation: LINK,
                },
            });
        });

        expect(
            valueOf(await readRefundsSince(LONG_AGO)).map(({ id }) => id),
        ).toEqual(['re_2', 're_1']);
        expect(
            server.requests.map(({ url }) =>
                new URL(url).searchParams.get('limit'),
            ),
        ).toEqual(['250', '250']);

        server.requests.length = 0;
        expect(
            valueOf(await readRefundsSince(new Date('2027-01-10T00:00:00Z'))),
        ).toEqual([]);
        expect(server.requests).toHaveLength(1);
        await server.stop();
    });

    it('without their rows are no answer, never empty', async () => {
        const server = answerWith(() =>
            hal({
                count: 0,
                _embedded: {},
                _links: {
                    self: LINK,
                    previous: null,
                    next: null,
                    documentation: LINK,
                },
            }),
        );

        expect(await findPayment('molpay_1', new Date())).toMatchObject({
            result: MollieResult.NoAnswer,
        });
        await server.stop();
    });
});

describe('an accepted answer that the client of Mollie does not know', () => {
    const made = {
        amount: { currency: 'EUR', value: '25.00' },
        createdAt: '2027-01-09T12:00:00+00:00',
    };

    it.each([
        [201, HAL],
        [201, 'application/json'],
        [202, HAL],
    ])('keeps the payment, status %i as %s', async (status, type) => {
        const server = answerWith(() =>
            Response.json(
                {
                    ...made,
                    id: 'tr_made',
                    status: 'open',
                    method: null,
                    metadata: null,
                    _links: { checkout: LINK },
                },
                { status, headers: { 'content-type': type } },
            ),
        );

        expect(valueOf(await pay())).toMatchObject({
            id: 'tr_made',
            payAddress: LINK.href,
        });
        await server.stop();
    });

    it('keeps the refund', async () => {
        const server = answerWith(({ method }) =>
            method === 'POST'
                ? hal(
                      {
                          ...made,
                          id: 're_made',
                          paymentId: 'tr_1',
                          status: 'pending',
                          metadata: { key: refundKey('1') },
                      },
                      201,
                  )
                : hal({
                      count: 0,
                      _embedded: { refunds: [] },
                      _links: {
                          self: LINK,
                          previous: null,
                          next: null,
                          documentation: LINK,
                      },
                  }),
        );
        const answer = await refundPayment({
            paymentId: 'tr_1',
            key: refundKey('1'),
            amountCents: 2500,
        });

        expect(valueOf(answer).id).toBe('re_made');
        await server.stop();
    });
});

describe('a page that the client of Mollie does not know', () => {
    const refund = {
        id: 're_odd',
        paymentId: 'tr_1',
        status: 'refunded',
        amount: { currency: 'EUR', value: '1.00' },
        createdAt: '2027-01-09T12:00:00+00:00',
    };

    function page(name: string, rows: readonly object[], next?: string) {
        return hal({
            count: rows.length,
            _embedded: { [name]: rows },
            _links: {
                self: LINK,
                previous: null,
                next: next === undefined ? null : { href: next, type: HAL },
                documentation: LINK,
            },
        });
    }

    it('with a refund without metadata does not stop a refund', async () => {
        const server = answerWith(({ method }) =>
            method === 'POST'
                ? hal(
                      {
                          ...refund,
                          id: 're_new',
                          metadata: { key: refundKey('1') },
                      },
                      201,
                  )
                : page('refunds', [refund]),
        );

        expect(valueOf(await readRefundsSince(LONG_AGO))).toMatchObject([
            { id: 're_odd', key: null, amountCents: 100 },
        ]);
        const answer = await refundPayment({
            paymentId: 'tr_1',
            key: refundKey('1'),
            amountCents: 100,
        });
        expect(valueOf(answer).id).toBe('re_new');
        await server.stop();
    });

    it('with a payment without an address keeps its rows', async () => {
        const server = answerWith(() =>
            page('payments', [
                {
                    resource: 'payment',
                    id: 'tr_old',
                    mode: 'test',
                    description: 'Bestelling 1',
                    profileId: 'pfl_invented',
                    sequenceType: 'oneoff',
                    billingAddress: null,
                    status: 'open',
                    amount: { currency: 'EUR', value: '12.45' },
                    method: 'ideal',
                    metadata: null,
                    createdAt: '2027-01-09T12:00:00+00:00',
                    _links: { self: LINK, dashboard: LINK, checkout: LINK },
                },
            ]),
        );

        expect(valueOf(await readPaymentsSince(LONG_AGO))).toMatchObject([
            { id: 'tr_old', amountCents: 1245, payAddress: LINK.href },
        ]);
        await server.stop();
    });

    it('is followed by the next page, until an older row', async () => {
        const server = answerWith(({ url }) =>
            new URL(url).searchParams.has('from')
                ? page('refunds', [{ ...refund, id: 're_last' }])
                : page(
                      'refunds',
                      [refund],
                      'https://mollie.example.test/v2/refunds?from=re_last',
                  ),
        );

        expect(
            valueOf(await readRefundsSince(LONG_AGO)).map(({ id }) => id),
        ).toEqual(['re_odd', 're_last']);
        expect(
            server.requests.map(({ url }) =>
                new URL(url).searchParams.get('from'),
            ),
        ).toEqual([null, 're_last']);

        server.requests.length = 0;
        expect(
            valueOf(await readRefundsSince(new Date('2027-01-10T00:00:00Z'))),
        ).toEqual([]);
        expect(server.requests).toHaveLength(1);
        await server.stop();
    });

    it.each([
        ['without its list', () => page('unheard', [refund])],
        [
            'with a row that we cannot read',
            () => page('refunds', [{ ...refund, amount: null }]),
        ],
        [
            'with a next page without a place to start',
            () => page('refunds', [refund], 'https://mollie.example.test/'),
        ],
    ])('is no answer %s', async (_name, make) => {
        const server = answerWith(make);

        expect(await readRefundsSince(LONG_AGO)).toMatchObject({
            result: MollieResult.NoAnswer,
        });
        await server.stop();
    });
});

describe('no certain answer', () => {
    it.each([400, 408, 409, 429, 500, 503])(
        'after status %i is never a refusal, and is not sent again',
        async (status) => {
            const server = answerWith(() =>
                hal(
                    {
                        status,
                        title: 'Invented',
                        detail: 'Invented',
                        _links: { documentation: LINK },
                    },
                    status,
                ),
            );

            expect(await pay()).toMatchObject({
                result: MollieResult.NoAnswer,
            });
            expect(server.requests).toHaveLength(1);
            await server.stop();
        },
    );

    it('after an answer that cannot be read is never a refusal', async () => {
        const payment = {
            resource: 'payment',
            id: 'tr_1',
            status: 'open',
            amount: { currency: 'EUR', value: '25.00' },
            method: null,
            metadata: null,
            createdAt: '2027-01-09T12:00:00+00:00',
            _links: {},
        };
        const bodies = [
            '<html>',
            '{}',
            JSON.stringify({ ...payment, status: 'unheard' }),
            JSON.stringify({ ...payment, amount: null }),
        ];
        for (const body of bodies) {
            const server = answerWith(
                () =>
                    new Response(body, {
                        status: 201,
                        headers: { 'content-type': HAL },
                    }),
            );

            expect(await pay()).toMatchObject({
                result: MollieResult.NoAnswer,
            });
            await server.stop();
        }
        expect(captureError).toHaveBeenCalledTimes(bodies.length);
    });

    it('that stops halfway ends in time and is never a refusal', async () => {
        const limit = giveUpSooner();
        const server = answerWith(
            () =>
                new Response(
                    new ReadableStream({
                        start: (controller) => {
                            controller.enqueue(
                                new TextEncoder().encode('{"id":'),
                            );
                        },
                    }),
                    { status: 201, headers: { 'content-type': HAL } },
                ),
        );

        expect(await pay()).toMatchObject({ result: MollieResult.NoAnswer });
        expect(limit).toHaveBeenCalledWith(LONGEST_ANSWER_MS);
        await server.stop();
    });

    it('never puts the text of an answer in the detail', async () => {
        const server = answerWith(
            () => new Response('klant@example.test', { status: 201 }),
        );
        const answer = await pay();

        expect(answer).toMatchObject({ result: MollieResult.NoAnswer });
        expect(JSON.stringify(answer)).not.toContain('klant');
        const [error] = vi.mocked(captureError).mock.calls[0] ?? [];
        expect(error).toMatchObject({ cause: undefined });
        expect(String(error)).not.toContain('klant');
        await server.stop();
    });

    it('when our own key cannot be read is never a refusal', async () => {
        readKey.mockRejectedValue(new Error('Invented'));

        expect(await pay()).toMatchObject({ result: MollieResult.NoAnswer });
        expect(await closePayment('tr_1')).toMatchObject({
            result: MollieResult.NoAnswer,
        });
    });

    it('when nobody listens is never a refusal', async () => {
        place.MOLLIE_API_ENDPOINT = SHOP;

        expect(await pay()).toMatchObject({ result: MollieResult.NoAnswer });
        expect(captureError).not.toHaveBeenCalled();
    });

    it.each([401, 403])(
        'after status %i leaves the state of a payment unknown',
        async (status) => {
            const server = answerWith(() =>
                Response.json({ status, detail: 'Invented' }, { status }),
            );

            expect(await readPayment('tr_1')).toMatchObject({
                result: MollieResult.NoAnswer,
            });
            expect(await pay()).toMatchObject({
                result: MollieResult.Refused,
            });
            await server.stop();
        },
    );
});

describe('reading without a key', () => {
    it('gives no answer', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });

        expect(await readPayment('tr_1')).toMatchObject({
            result: MollieResult.NoAnswer,
        });
    });
});

describe('where a request may go', () => {
    it.each(['local', 'test', ''])(
        'refuses a live key in the mode "%s"',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const server = answerWith(() => new Response(null));
            if (mode !== 'local') {
                delete place.MOLLIE_API_ENDPOINT;
            }
            readKey.mockResolvedValue({ ok: true, value: 'live_invented' });

            expect(await pay()).toMatchObject({
                result: MollieResult.Refused,
            });
            expect(server.requests).toHaveLength(0);
            await server.stop();
        },
    );

    it('sends nothing in local without the pretend Mollie', async () => {
        delete place.MOLLIE_API_ENDPOINT;

        expect(await pay()).toMatchObject({ result: MollieResult.Refused });
    });

    it('sends nothing without a key', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });

        expect(await pay()).toMatchObject({ result: MollieResult.Refused });
        expect(await readPayment('tr_1')).toMatchObject({
            result: MollieResult.NoAnswer,
        });
    });
});
