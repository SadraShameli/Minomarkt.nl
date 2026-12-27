import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../../../src/api/wp-json/mollie/v1/webhook/route.ts';

const { countAttempt, listMolliePayments, run } = vi.hoisted(() => ({
    countAttempt: vi.fn(),
    listMolliePayments: vi.fn(),
    run: vi.fn(),
}));

vi.mock('../../../../../../src/workflows/payments/save-message.ts', () => ({
    saveMessage: () => ({ run }),
}));
vi.mock('../../../../../../src/api/limits/count.ts', () => ({ countAttempt }));
vi.mock('../../../../../../src/api/limits/visitor.ts', () => ({
    readVisitor: () => '192.0.2.1',
}));
vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));

async function post(body: unknown): Promise<number | undefined> {
    const sendStatus = vi.fn<(status: number) => void>();
    await POST(
        {
            body,
            scope: { resolve: () => ({ listMolliePayments }) },
        } as unknown as MedusaRequest,
        { sendStatus } as unknown as MedusaResponse,
    );
    return sendStatus.mock.calls[0]?.[0];
}

beforeEach(() => {
    run.mockReset().mockResolvedValue({ result: 'molmsg_1' });
    countAttempt.mockReset().mockResolvedValue({ allowed: true });
    listMolliePayments.mockReset().mockResolvedValue([]);
});

describe('POST /wp-json/mollie/v1/webhook', () => {
    it('saves the number before it answers', async () => {
        expect(await post({ id: 'tr_invented' })).toBe(200);
        expect(run).toHaveBeenCalledWith({
            input: { mollieId: 'tr_invented' },
        });
    });

    it.each([{ id: 'invented' }, { id: 'tr_../x' }, { id: `tr_${'a'.repeat(62)}` }, {}, undefined])(
        'answers the same for %j, and saves nothing',
        async (body) => {
            expect(await post(body)).toBe(200);
            expect(run).not.toHaveBeenCalled();
        },
    );

    it('stops made-up numbers, and Mollie may send a real one again', async () => {
        countAttempt.mockResolvedValue({ allowed: false });
        expect(await post({ id: 'tr_madeup' })).toBe(503);
        expect(run).not.toHaveBeenCalled();
    });

    it('never counts a payment that the shop knows', async () => {
        countAttempt.mockResolvedValue({ allowed: false });
        listMolliePayments.mockResolvedValue([{ id: 'molpay_1' }]);
        expect(await post({ id: 'tr_known' })).toBe(200);
        expect(run).toHaveBeenCalledOnce();
        expect(countAttempt).not.toHaveBeenCalled();
    });

    it('asks Mollie to send it again when saving failed', async () => {
        run.mockRejectedValue(new Error('Invented fault'));
        expect(await post({ id: 'tr_invented' })).toBe(503);
    });
});
