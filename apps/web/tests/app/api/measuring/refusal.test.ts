import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/api/measuring/refusal/route';

const { sendRefusal } = vi.hoisted(() => ({ sendRefusal: vi.fn() }));

vi.mock('~/server/shop', () => ({ sendRefusal }));

const NUMBER = '1234567890.1700000000';

function ask(body: string): Promise<Response> {
    return POST(
        new Request('https://shop.example.test/api/measuring/refusal', {
            body,
            method: 'POST',
        }),
    );
}

beforeEach(() => {
    sendRefusal.mockReset().mockResolvedValue({ received: true });
});

describe('refusing to be measured', () => {
    it('passes the number on and answers without content', async () => {
        const answer = await ask(JSON.stringify({ clientId: NUMBER }));
        expect(sendRefusal).toHaveBeenCalledExactlyOnceWith({
            clientId: NUMBER,
            kind: 'measuring',
        });
        expect(answer.status).toBe(204);
        expect(answer.headers.get('cache-control')).toBe('no-store');
        expect(await answer.text()).toBe('');
    });

    it.each([
        ['no number', '{}'],
        ['the whole cookie', JSON.stringify({ clientId: `GA1.1.${NUMBER}` })],
        ['a pattern', JSON.stringify({ clientId: '%' })],
        ['something else than a text', JSON.stringify({ clientId: {} })],
        ['no JSON', 'clientId'],
        ['nothing', ''],
    ])('does not pass on %s', async (_name, body) => {
        expect((await ask(body)).status).toBe(400);
        expect(sendRefusal).not.toHaveBeenCalled();
    });

    it('says when to try again after too many refusals', async () => {
        sendRefusal.mockResolvedValue({
            code: ProblemCode.TooManyAttempts,
            values: { limit: 'measuring_refusal', waitSeconds: 60 },
        });
        const answer = await ask(JSON.stringify({ clientId: NUMBER }));
        expect(answer.status).toBe(429);
        expect(answer.headers.get('retry-after')).toBe('60');
    });

    it('says that the shop did not answer', async () => {
        sendRefusal.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        const answer = await ask(JSON.stringify({ clientId: NUMBER }));
        expect(answer.status).toBe(503);
    });
});
