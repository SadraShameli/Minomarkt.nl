import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    PaymentOutcome,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '~/lib/problem';
import { payKey, PaymentAtMollie } from '~/modules/mollie/schemas';
import {
    closeOneAttempt,
    lookUpAttempt,
    makeAttempt,
    mayStillBePaid,
    repeatAttempt,
    saveAnswerOfMollie,
    sendNewAttempt,
} from '~/workflows/payments/attempts';
import {
    isAsPlaced,
    isWanted,
    openAttempt,
} from '~/workflows/payments/start-payment';

import { ORDER, pretendPayments, WANTED } from './pretend-payments';

const MINUTE = 60_000;
const SHOP = 'http://127.0.0.1:1';

const { place, readKey } = vi.hoisted(() => {
    const place: { MOLLIE_API_ENDPOINT?: string } = {};
    return {
        place,
        readKey: vi.fn(),
    };
});

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: SHOP, ...place }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey,
    readSettings: vi.fn(),
}));

let folder: string;
let mollie: ReturnType<typeof startMollie>;
let payments: ReturnType<typeof pretendPayments>;

beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'start-payment-'));
    mollie = startMollie({ port: 0, file: path.join(folder, 'state.json') });
    place.MOLLIE_API_ENDPOINT = mollie.address;
    readKey.mockResolvedValue({ ok: true, value: 'test_invented' });
    vi.stubEnv('SHOP_MODE', 'local');
    payments = pretendPayments();
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await mollie.stop();
    rmSync(folder, { recursive: true });
});

function open(changes: { amountCents?: number; method?: PayMethod } = {}) {
    return openAttempt(payments.scope, ORDER, { ...WANTED, ...changes }, null);
}

function payWithCard(cardToken = 'tkn_invented') {
    return openAttempt(
        payments.scope,
        ORDER,
        { ...WANTED, method: PayMethod.CreditCard },
        cardToken,
    );
}

function choose(mollieId: string | null, choice: PaymentChoice) {
    return fetch(`${mollie.address}/pay/${mollieId}`, {
        method: 'POST',
        body: new URLSearchParams({ choice }),
        redirect: 'manual',
    });
}

async function unanswered(method: PayMethod, minutesAgo: number) {
    const row = await makeAttempt(payments.scope, { ...WANTED, method });
    return payments.service.updateMolliePayments({
        id: row.id,
        created_at: new Date(Date.now() - minutesAgo * MINUTE),
    });
}

describe('openAttempt', () => {
    it('writes the row first, then makes the payment', async () => {
        const attempt = await open();
        expect(attempt).toMatchObject({
            state: PaymentState.Open,
            amount_cents: 2500,
            attempt: 1,
        });
        expect(attempt.mollie_id).toMatch(/^tr_/);
        expect(attempt.pay_address).toContain('/pay/');
    });

    it('returns to the current page language after switching', async () => {
        const method = PayMethod.Bancontact;
        const first = await open({ method });
        const wanted = { ...WANTED, method, language: Locale.Persian };
        const next = await openAttempt(payments.scope, ORDER, wanted, null);
        expect(next.id).not.toBe(first.id);
        expect(next.language).toBe(Locale.Persian);
        const answer = await choose(next.mollie_id, PaymentChoice.Paid);
        expect(answer.headers.get('location')).toContain('/fa/');
    });

    it('never duplicates an open iDEAL payment on a language switch', async () => {
        const first = await open();
        const wanted = { ...WANTED, language: Locale.Persian };
        const attempt = openAttempt(payments.scope, ORDER, wanted, null);
        const result = await attempt.catch((error: unknown) => error);
        expect(readProblem(result)?.code).toBe(ProblemCode.PaymentUnanswered);
        expect(payments.rows.size).toBe(1);
        expect(payments.rows.get(first.id)?.state).toBe(PaymentState.Open);
    });

    it.each(Object.values(PayMethod))(
        'reuses the open %s link and records one simulated payment',
        async (method) => {
            const first = await open({ method });
            expect(first.state).toBe(PaymentState.Open);
            expect(first.pay_address).toContain('/pay/');
            expect((await open({ method })).id).toBe(first.id);
            await choose(first.mollie_id, PaymentChoice.Paid);
            const paid = await lookUpAttempt(payments.scope, first);
            expect(paid.state).toBe(PaymentState.Paid);
            expect(paid.amount_cents).toBe(WANTED.amountCents);
            expect(payments.rows.size).toBe(1);
        },
    );

    it.each([
        { orderId: 'other' },
        { attemptId: 'other', key: 'wrong' },
        { orderId: 'other', attemptId: 7, key: 'wrong' },
        'malformed',
    ])('rejects malformed metadata from Mollie', async (metadata) => {
        const attempt = await open();
        const payment = PaymentAtMollie.parse({
            id: attempt.mollie_id,
            amount: { currency: 'EUR', value: '25.00' },
            createdAt: '2027-01-09T12:00:00Z',
            status: PaymentState.Open,
            metadata,
            links: { checkout: { href: 'https://other.example.test/' } },
        });
        expect(payment.payAddress).toBeNull();
        await expect(
            saveAnswerOfMollie(payments.scope, attempt, payment),
        ).rejects.toThrow('references do not match');
        expect(payments.rows.get(attempt.id)?.pay_address).toBeNull();
    });

    it('never sends someone to a mismatched checkout', async () => {
        const attempt = await open();
        const metadata = {
            attemptId: attempt.id,
            key: payKey(attempt.id),
            orderId: attempt.order_id,
        };
        const payment: PaymentAtMollie = {
            amountCents: attempt.amount_cents,
            createdAt: '2027-01-09T12:00:00.000Z',
            currency: 'EUR',
            endedAt: null,
            id: attempt.mollie_id ?? '',
            metadata,
            method: PayMethod.Ideal,
            paidAt: null,
            payAddress: 'https://bank.example.test/pay',
            status: PaymentState.Open,
        };
        for (const mismatch of [{ amountCents: 1 }, { currency: 'USD' }]) {
            const saved = await saveAnswerOfMollie(payments.scope, attempt, {
                ...payment,
                ...mismatch,
            });
            expect(saved.pay_address).toBeNull();
        }
        for (const mismatch of [
            { id: 'tr_other' },
            { metadata: { ...metadata, orderId: 'order_other' } },
            { metadata: { ...metadata, attemptId: 'other' } },
            { metadata: { ...metadata, key: 'other' } },
        ]) {
            await expect(
                saveAnswerOfMollie(payments.scope, attempt, {
                    ...payment,
                    ...mismatch,
                }),
            ).rejects.toThrow('references do not match');
            expect(payments.rows.get(attempt.id)).toMatchObject({
                mollie_id: attempt.mollie_id,
                pay_address: null,
            });
        }
    });

    it('gives a second press the same payment (1)', async () => {
        const first = await open();
        expect(await open()).toEqual(first);
        expect(payments.rows.size).toBe(1);
    });

    it('keeps Google Pay open and records a card fallback', async () => {
        const first = await open({ method: PayMethod.GooglePay });
        expect(first.method).toBe(PayMethod.GooglePay);
        expect(await open({ method: PayMethod.GooglePay })).toEqual(first);
        expect(payments.rows.size).toBe(1);
        await choose(first.mollie_id, PaymentChoice.Paid);
        const paid = await lookUpAttempt(payments.scope, first);
        expect(paid).toMatchObject({
            method: PayMethod.CreditCard,
            state: PaymentState.Paid,
        });
    });

    it.each([
        [PayMethod.GooglePay, PayMethod.GooglePay],
        [PayMethod.GooglePay, PayMethod.ApplePay],
        [PayMethod.ApplePay, PayMethod.ApplePay],
        [PayMethod.CreditCard, PayMethod.ApplePay],
        [null, PayMethod.GooglePay],
    ] as const)('records %s settled with %s', async (method, wallet) => {
        const row = await makeAttempt(payments.scope, { ...WANTED, method });
        const answer = {
            id: 'tr_wallet',
            amount: { currency: 'EUR', value: '25.00' },
            createdAt: '2027-01-09T12:00:00Z',
            links: {},
            metadata: {
                key: payKey(row.id),
                attemptId: row.id,
                orderId: ORDER.order_id,
            },
            method: PayMethod.CreditCard,
        };
        const pending = await saveAnswerOfMollie(
            payments.scope,
            row,
            PaymentAtMollie.parse({ ...answer, status: PaymentState.Pending }),
        );
        expect(pending.method).toBe(method ?? PayMethod.CreditCard);
        const paid = await saveAnswerOfMollie(
            payments.scope,
            pending,
            PaymentAtMollie.parse({
                ...answer,
                status: PaymentState.Paid,
                details: { wallet },
            }),
        );
        expect(paid.method).toBe(wallet);
    });

    it('does not open a second payment while the first waits for its booking', async () => {
        const first = await open({ method: PayMethod.GooglePay });
        await choose(first.mollie_id, PaymentChoice.Paid);
        const found = await open({ method: PayMethod.Ideal });
        expect(found).toMatchObject({
            id: first.id,
            outcome: PaymentOutcome.None,
            state: PaymentState.Paid,
        });
        expect(await payWithCard()).toEqual(found);
        expect(payments.rows.size).toBe(1);
    });

    it('never sends another card to the bank page of the first', async () => {
        const first = await payWithCard();
        await expect(payWithCard('tkn_other')).rejects.toThrow();
        expect(payments.rows.size).toBe(1);
        await choose(first.mollie_id, PaymentChoice.Paid);
        expect((await open()).state).toBe(PaymentState.Paid);
    });

    it('answers a repeated press of one card with its own payment', async () => {
        const first = await payWithCard();
        expect(await payWithCard()).toEqual(first);
        expect(first.id).not.toContain('tkn_invented');
        await payments.service.updateMolliePayments({
            id: first.id,
            state: PaymentState.Failed,
        });
        expect((await payWithCard()).state).toBe(PaymentState.Failed);
        expect(payments.rows.size).toBe(1);
    });

    it('waits for the booking of a replaced payment that was paid', async () => {
        const first = await payWithCard();
        await closeOneAttempt(payments.scope, first);
        const next = await payWithCard('tkn_other');
        await choose(first.mollie_id, PaymentChoice.Paid);
        const replaced = payments.rows.get(first.id);
        await lookUpAttempt(payments.scope, replaced ?? first);
        const found = await open({ method: PayMethod.Ideal });
        expect(found).toMatchObject({
            id: first.id,
            state: PaymentState.Replaced,
        });
        expect(found.paid_at).not.toBeNull();
        expect(payments.rows.get(next.id)?.state).toBe(PaymentState.Open);
        expect(payments.rows.size).toBe(2);
    });

    it('goes on with a card that the bank is looking at', async () => {
        const first = await payWithCard();
        await choose(first.mollie_id, PaymentChoice.Late);
        await lookUpAttempt(payments.scope, first);
        expect((await payWithCard('tkn_other')).id).toBe(first.id);
        expect(payments.rows.size).toBe(1);
    });

    it('keeps Apple Pay across the redirect and reconciliation', async () => {
        const first = await open({ method: PayMethod.ApplePay });
        expect(first.method).toBe(PayMethod.ApplePay);
        expect(await open({ method: PayMethod.ApplePay })).toEqual(first);
        await choose(first.mollie_id, PaymentChoice.Paid);
        const paid = await lookUpAttempt(payments.scope, first);
        expect(paid).toMatchObject({
            method: PayMethod.ApplePay,
            state: PaymentState.Paid,
        });
        expect(payments.rows.size).toBe(1);
    });

    it('recovers the hosted wallet with its original key', async () => {
        const first = await open({ method: PayMethod.GooglePay });
        await payments.service.updateMolliePayments({
            id: first.id,
            mollie_id: null,
            state: PaymentState.Creating,
        });
        const again = await open({ method: PayMethod.GooglePay });
        expect(again.mollie_id).toBe(first.mollie_id);
        expect(again.method).toBe(PayMethod.GooglePay);
        expect(payments.rows.size).toBe(1);
    });

    it.each([null, 'http://bank.example.test/'])(
        'recovers the original bank link on retry (%s)',
        async (pay_address) => {
            const first = await open();
            await payments.service.updateMolliePayments({
                id: first.id,
                pay_address,
            });
            const replay = await openAttempt(
                payments.scope,
                ORDER,
                WANTED,
                null,
                true,
            );
            expect(replay.id).toBe(first.id);
            const next = await open();
            expect(next.id).toBe(first.id);
            expect(next.pay_address).toContain('/pay/');
            expect((await open()).id).toBe(next.id);
            expect(payments.rows.size).toBe(1);
        },
    );

    it.each([PaymentChoice.Paid, PaymentChoice.Late])(
        'stops replacement if the bank reports %s while closing',
        async (choice) => {
            const first = await open();
            await payments.service.updateMolliePayments({
                id: first.id,
                pay_address: null,
            });
            await choose(first.mollie_id, choice);
            const result = await open();
            expect(result.id).toBe(first.id);
            expect(result.state).toBe(
                choice === PaymentChoice.Paid
                    ? PaymentState.Paid
                    : PaymentState.Pending,
            );
            expect(payments.rows.size).toBe(1);
        },
    );

    it('replays a non-card press without opening another transaction', async () => {
        const press = (key: string) =>
            openAttempt(payments.scope, ORDER, WANTED, null, false, key);
        const first = await press('press-one');
        await payments.service.updateMolliePayments({
            id: first.id,
            pay_address: null,
        });
        await expect(press('press-one')).rejects.toThrow();
        expect(payments.rows.size).toBe(1);
        await choose(first.mollie_id, PaymentChoice.Failed);
        const next = await press('press-two');
        expect(next.id).not.toBe(first.id);
        expect((await press('press-one')).state).toBe(PaymentState.Failed);
        expect(payments.rows.size).toBe(2);
    });

    it('never retries a broken card link with the same token', async () => {
        const first = await payWithCard();
        await payments.service.updateMolliePayments({
            id: first.id,
            pay_address: null,
        });
        await expect(payWithCard()).rejects.toThrow();
        expect(payments.rows.size).toBe(1);
        await expect(payWithCard('tkn_fresh')).rejects.toThrow();
        expect(payments.rows.size).toBe(1);
    });

    it('keeps the original attempt on an unanswered retry', async () => {
        const first = await open();
        await payments.service.updateMolliePayments({
            id: first.id,
            pay_address: null,
        });
        await mollie.stop();
        try {
            await expect(open()).rejects.toThrow();
            expect(payments.rows.size).toBe(1);
            expect(payments.rows.get(first.id)?.state).toBe(PaymentState.Open);
        } finally {
            mollie = startMollie({
                port: 0,
                file: path.join(folder, 'state.json'),
            });
        }
    });

    it('makes a new attempt after a failed one (2)', async () => {
        const first = await open();
        await payments.service.updateMolliePayments({
            id: first.id,
            state: PaymentState.Failed,
        });
        const second = await open();
        expect(second.attempt).toBe(2);
        expect(second.mollie_id).not.toBe(first.mollie_id);
    });

    it('closes an attempt with another amount or method first', async () => {
        const first = await open({ method: PayMethod.Bancontact });
        const second = await open({ amountCents: 1950 });
        expect(second.amount_cents).toBe(1950);
        expect(payments.rows.get(first.id)?.state).not.toBe(PaymentState.Open);
    });

    it('never makes a second payment when the first is paid', async () => {
        const first = await open();
        await choose(first.mollie_id, PaymentChoice.Paid);
        const answer = await open({ amountCents: 1950 });
        expect(answer).toMatchObject({
            id: first.id,
            state: PaymentState.Paid,
        });
        expect(payments.rows.size).toBe(1);
    });

    it('asks again with the same key when there was no answer', async () => {
        const row = await makeAttempt(payments.scope, WANTED);
        const known = await sendNewAttempt(payments.scope, row, ORDER, null);
        await payments.service.updateMolliePayments({
            id: row.id,
            mollie_id: null,
            state: PaymentState.Creating,
        });
        const again = await open();
        expect(again.id).toBe(row.id);
        expect(again.mollie_id).toBe(known.mollie_id);
        expect(payments.rows.size).toBe(1);
    });

    it('refuses without a key, and leaves nothing open', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });
        expect((await open()).state).toBe(PaymentState.Failed);
    });
});

describe('isAsPlaced', () => {
    const CARD = 'tkn_invented';
    const known = () => [...payments.rows.values()];
    const asPlaced = (
        changes: Partial<Parameters<typeof isAsPlaced>[3]> = {},
        openCents = 2500,
        order = ORDER,
    ) =>
        isAsPlaced(known(), order, openCents, {
            cardToken: null,
            method: PayMethod.Ideal,
            placedForCents: 2500,
            ...changes,
        });

    it('starts the first payment only for the agreed amount, in time', () => {
        expect(asPlaced()).toBe(true);
        expect(asPlaced({}, 3500)).toBe(false);
        const late = { ...ORDER, hold_until: new Date(Date.now() - MINUTE) };
        expect(asPlaced({}, 2500, late)).toBe(false);
    });

    it('goes on with the open payment and never replaces it', async () => {
        const first = await open();
        expect(asPlaced()).toBe(true);
        expect(asPlaced({ method: PayMethod.GooglePay })).toBe(false);
        expect(
            asPlaced({ cardToken: CARD, method: PayMethod.CreditCard }),
        ).toBe(false);
        await payments.service.updateMolliePayments({
            id: first.id,
            state: PaymentState.Failed,
        });
        expect(asPlaced()).toBe(false);
    });

    it('knows the same card, and refuses another one', async () => {
        await payWithCard(CARD);
        const method = PayMethod.CreditCard;
        expect(asPlaced({ cardToken: CARD, method })).toBe(true);
        expect(asPlaced({ cardToken: 'tkn_other', method })).toBe(false);
    });

    it('leaves the choice free on the page of the order', async () => {
        await open();
        expect(
            isAsPlaced(known(), ORDER, 3500, {
                cardToken: null,
                method: PayMethod.GooglePay,
            }),
        ).toBe(true);
    });
});

describe('a card payment without an answer', () => {
    it('is only looked up, and may still appear', async () => {
        const young = await unanswered(PayMethod.CreditCard, 1);
        expect(await open({ method: PayMethod.CreditCard })).toEqual(young);
        expect(payments.rows.size).toBe(1);
    });

    it('has failed when it is not there later', async () => {
        const old = await unanswered(PayMethod.CreditCard, 3);
        const answer = await repeatAttempt(payments.scope, old, ORDER);
        expect(answer.state).toBe(PaymentState.Failed);
    });
});

describe('closeOneAttempt', () => {
    it('reads the payment again before it calls it replaced', async () => {
        const attempt = await open();
        await choose(attempt.mollie_id, PaymentChoice.Paid);
        expect((await closeOneAttempt(payments.scope, attempt)).state).toBe(
            PaymentState.Paid,
        );
    });

    it('marks an attempt without any answer as replaced', async () => {
        const attempt = await open();
        await mollie.stop();
        expect((await closeOneAttempt(payments.scope, attempt)).state).toBe(
            PaymentState.Replaced,
        );
        mollie = startMollie({
            port: 0,
            file: path.join(folder, 'state.json'),
        });
    });

    it('leaves an attempt without a payment behind as replaced', async () => {
        const attempt = await unanswered(PayMethod.Ideal, 1);
        expect((await closeOneAttempt(payments.scope, attempt)).state).toBe(
            PaymentState.Replaced,
        );
    });
});

describe('mayStillBePaid', () => {
    it.each([
        [PaymentState.Creating, true],
        [PaymentState.Open, true],
        [PaymentState.Paid, true],
        [PaymentState.Replaced, true],
        [PaymentState.Failed, false],
        [PaymentState.Canceled, false],
        [PaymentState.Expired, false],
    ])('may still be paid while %s: %s', async (state, may) => {
        const row = await makeAttempt(payments.scope, WANTED);
        expect(mayStillBePaid({ ...row, state })).toBe(may);
        expect(
            mayStillBePaid({ ...row, outcome: PaymentOutcome.Booked, state }),
        ).toBe(false);
    });
});

describe('a replaced attempt that Mollie answers later', () => {
    async function replaced() {
        const known = await open();
        const attempt = await payments.service.updateMolliePayments({
            id: known.id,
            mollie_id: null,
            state: PaymentState.Replaced,
        });
        return { attempt, mollieId: known.mollie_id };
    }

    it('gets its number, and stays replaced', async () => {
        const { attempt, mollieId } = await replaced();
        expect(await lookUpAttempt(payments.scope, attempt)).toMatchObject({
            mollie_id: mollieId,
            state: PaymentState.Replaced,
        });
    });

    it.each([
        [PaymentState.Paid, PaymentState.Replaced],
        [PaymentState.Failed, PaymentState.Failed],
    ] as const)('%s is saved as %s', async (status, state) => {
        const { attempt, mollieId } = await replaced();
        expect(
            await saveAnswerOfMollie(payments.scope, attempt, {
                amountCents: 2500,
                createdAt: '2027-01-09T12:00:00.000Z',
                currency: 'EUR',
                endedAt: null,
                id: mollieId ?? '',
                metadata: {
                    key: payKey(attempt.id),
                    attemptId: attempt.id,
                    orderId: ORDER.order_id,
                },
                method: PayMethod.CreditCard,
                paidAt: null,
                payAddress: null,
                status,
            }),
        ).toMatchObject({ mollie_id: mollieId, pay_address: null, state });
    });
});

describe('isWanted', () => {
    const attempt = {
        amount_cents: 2500,
        method: PayMethod.Ideal,
        state: PaymentState.Open,
    };

    it('takes any method when none was chosen', () => {
        const amountCents = 2500;
        expect(isWanted(attempt, { amountCents, method: null })).toBe(true);
        expect(
            isWanted(attempt, { amountCents, method: PayMethod.CreditCard }),
        ).toBe(false);
    });
});
