import {
    PaymentOutcome,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startMollie } from '../../../../../infra/local/mollie/server.ts';
import { PaymentChoice } from '../../../../../infra/local/mollie/store.ts';
import {
    closeOneAttempt,
    lookUpAttempt,
    makeAttempt,
    mayStillBePaid,
    repeatAttempt,
    saveAnswerOfMollie,
    sendNewAttempt,
} from '../../../src/workflows/payments/attempts.ts';
import {
    isWanted,
    openAttempt,
} from '../../../src/workflows/payments/start-payment.ts';
import { ORDER, pretendPayments, WANTED } from './pretend-payments.ts';

const MINUTE = 60_000;
const SHOP = 'http://127.0.0.1:1';

const { place, readKey } = vi.hoisted(() => ({
    place: {} as { MOLLIE_API_ENDPOINT?: string },
    readKey: vi.fn(),
}));

vi.mock('../../../src/workflows/orders/whole-order.ts', () => ({
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: SHOP, ...place }),
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey,
    readSettings: vi.fn(),
}));
vi.mock('../../../src/workflows/staff-orders/read/read-order.ts', () => ({
    readOrder: vi.fn(),
}));

let folder: string;
let mollie: ReturnType<typeof startMollie>;
let payments: ReturnType<typeof pretendPayments>;

beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'start-payment-'));
    mollie = startMollie({ port: 0, file: join(folder, 'state.json') });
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
    return openAttempt(
        payments.scope,
        ORDER,
        { ...WANTED, ...changes },
        null,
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
            key: `mino-pay:${attempt.id}`,
        });
        expect(attempt.mollie_id).toMatch(/^tr_/);
        expect(attempt.pay_address).toContain('/pay/');
    });

    it('gives a second press the same payment (1)', async () => {
        const first = await open();
        expect(await open()).toEqual(first);
        expect(payments.rows.size).toBe(1);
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
        const first = await open();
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
        mollie = startMollie({ port: 0, file: join(folder, 'state.json') });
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
                canBeClosed: false,
                createdAt: '2027-01-09T12:00:00.000Z',
                currency: 'EUR',
                endedAt: null,
                id: mollieId ?? '',
                metadata: null,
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
