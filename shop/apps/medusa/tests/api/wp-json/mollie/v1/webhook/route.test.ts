import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../../../src/api/wp-json/mollie/v1/webhook/route.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('../../../../../../src/workflows/payments/save-message.ts', () => ({
    saveMessage: () => ({ run }),
}));
vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));

async function post(body: unknown): Promise<number | undefined> {
    const sendStatus = vi.fn<(status: number) => void>();
    await POST(
        { body, scope: {} } as unknown as MedusaRequest,
        { sendStatus } as unknown as MedusaResponse,
    );
    return sendStatus.mock.calls[0]?.[0];
}

beforeEach(() => {
    run.mockReset().mockResolvedValue({ result: 'molmsg_1' });
});

describe('POST /wp-json/mollie/v1/webhook', () => {
    it('saves the number before it answers', async () => {
        expect(await post({ id: 'tr_invented' })).toBe(200);
        expect(run).toHaveBeenCalledWith({
            input: { mollieId: 'tr_invented' },
        });
    });

    it.each([{ id: 'invented' }, { id: 'tr_../x' }, {}, undefined])(
        'answers the same for %j, and saves nothing',
        async (body) => {
            expect(await post(body)).toBe(200);
            expect(run).not.toHaveBeenCalled();
        },
    );

    it('asks Mollie to send it again when saving failed', async () => {
        run.mockRejectedValue(new Error('Invented fault'));
        expect(await post({ id: 'tr_invented' })).toBe(503);
    });
});
