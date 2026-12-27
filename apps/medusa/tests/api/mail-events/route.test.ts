import { createHmac } from 'node:crypto';

import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { matching } from '@minomarkt/medusa/tests/matching';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/mail-events/route';
import { mailEvents } from '~/api/rules/mail-events';

const SECRET = 'whsec_invented';
const NOW = new Date('2027-01-09T12:00:00.000Z');

const { readKey, run } = vi.hoisted(() => ({
    readKey: vi.fn(),
    run: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({ readKey }));
vi.mock('~/workflows/messages/block-address', async () => {
    const { z } = await import('zod');
    return {
        blockAddress: () => ({ run }),
        MailReport: z.object({
            data: z.record(z.string(), z.unknown()),
            event: z.string(),
            id: z.string(),
        }),
    };
});

const report = {
    data: { recipient: 'anna@example.test' },
    event: 'message.hard_bounced',
    id: 'report_1',
    timestamp: '2027-01-09T12:00:00.000000Z',
};
const body = JSON.stringify(report);

function headersFor(text: string, at: Date, secret = SECRET) {
    const seconds = String(Math.floor(at.getTime() / 1000));
    const signature = createHmac('sha256', secret)
        .update(`${seconds}.${text}`)
        .digest('hex');
    return {
        'x-lettermint-delivery': seconds,
        'x-lettermint-signature': `t=${seconds},v1=${signature}`,
    };
}

async function post(
    headers: Record<string, string>,
    text = body,
): Promise<number | undefined> {
    const sendStatus = vi.fn<(status: number) => void>();
    await POST(
        {
            headers,
            rawBody: Buffer.from(text),
            scope: {},
        } as unknown as MedusaRequest,
        { sendStatus } as unknown as MedusaResponse,
    );
    return sendStatus.mock.calls[0]?.[0];
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    readKey.mockResolvedValue({ ok: true, value: SECRET });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the address for reports about mail', () => {
    it('keeps the unchanged body, which the signature covers', () => {
        expect(mailEvents.rules).toMatchObject([
            { address: '/mail-events', body: { preserveRawBody: true } },
        ]);
    });

    it('hands over a genuine report and answers 200', async () => {
        expect(await post(headersFor(body, NOW))).toBe(200);
        expect(run).toHaveBeenCalledExactlyOnceWith({
            input: matching(
                expect.objectContaining({
                    event: 'message.hard_bounced',
                    id: 'report_1',
                }),
            ),
        });
    });

    it.each([
        ['another secret', headersFor(body, NOW, 'whsec_other'), body],
        ['a changed body', headersFor(body, NOW), body.replace('anna', 'bob')],
        [
            'a report of 10 minutes ago',
            headersFor(body, new Date(NOW.getTime() - 600_000)),
            body,
        ],
        ['no signature', {}, body],
    ])('refuses %s', async (_name, headers, text) => {
        await expect(post(headers, text)).rejects.toMatchObject({
            type: 'unauthorized',
        });
        expect(run).not.toHaveBeenCalled();
    });

    it('asks to come back while the secret cannot be read', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });
        expect(await post(headersFor(body, NOW))).toBe(503);
        expect(run).not.toHaveBeenCalled();
    });

    it('does not say 200 when the work failed', async () => {
        run.mockRejectedValue(new Error('invented fault'));
        await expect(post(headersFor(body, NOW))).rejects.toThrow(
            'invented fault',
        );
    });
});
