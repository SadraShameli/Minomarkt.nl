import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as challenge } from '~/app/api/requests/challenge/route';
import { GET as start } from '~/app/api/requests/start/route';

const { noteRequestStart, readChallenge } = vi.hoisted(() => ({
    noteRequestStart: vi.fn(),
    readChallenge: vi.fn(),
}));

vi.mock('~/server/shop', () => ({
    isProblem: (answer: object) => 'code' in answer,
    noteRequestStart,
    readChallenge,
}));

const CHALLENGE = { parameters: { nonce: 'invented' }, signature: 'invented' };

const REFUSED: ShopProblem = {
    code: ProblemCode.TooManyAttempts,
    values: { limit: 'form_start', waitSeconds: 90 },
};
const BUSY: ShopProblem = { code: ProblemCode.Busy, values: {} };

beforeEach(() => {
    noteRequestStart.mockReset().mockResolvedValue({ received: true });
    readChallenge.mockReset().mockResolvedValue(CHALLENGE);
});

describe('the addresses of the spam check', () => {
    it('gives the challenge as it came, never kept', async () => {
        const answer = await challenge();
        expect(answer.status).toBe(200);
        expect(answer.headers.get('cache-control')).toBe('no-store');
        expect(await answer.json()).toEqual(CHALLENGE);
    });

    it('notes the start without content, never kept', async () => {
        const answer = await start();
        expect(noteRequestStart).toHaveBeenCalledOnce();
        expect(answer.status).toBe(204);
        expect(answer.headers.get('cache-control')).toBe('no-store');
    });

    it.each([
        ['challenge', challenge, readChallenge],
        ['start', start, noteRequestStart],
    ])('never keeps a refusal of the %s', async (_name, ask, medusa) => {
        medusa.mockResolvedValueOnce(REFUSED);
        const refused = await ask();
        expect(refused.status).toBe(429);
        expect(refused.headers.get('retry-after')).toBe('90');
        expect(refused.headers.get('cache-control')).toBe('no-store');

        medusa.mockResolvedValueOnce(BUSY);
        const silent = await ask();
        expect(silent.status).toBe(503);
        expect(silent.headers.get('cache-control')).toBe('no-store');
    });
});
