import { ProblemCode } from '@minomarkt/shared/problems';
import { RefusalKind } from '@minomarkt/shared/values/people';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '~/app/api/afmelden/route';

const { sendRefusal } = vi.hoisted(() => ({ sendRefusal: vi.fn() }));

vi.mock('~/server/shop', () => ({ sendRefusal }));

function ask(query: string): NextRequest {
    return new NextRequest(`https://shop.example.test/api/afmelden${query}`);
}

beforeEach(() => {
    sendRefusal.mockReset().mockResolvedValue({ received: true });
});

describe('the stop link of a mail program', () => {
    it.each(['?key=a%2Bb', '?mino_review_optout=1&key=a%2Bb'])(
        'stops at once for a POST to %s',
        async (query) => {
            const answer = await POST(ask(query));
            expect(answer.status).toBe(200);
            expect(sendRefusal).toHaveBeenCalledExactlyOnceWith({
                key: 'a+b',
                kind: RefusalKind.Review,
            });
        },
    );

    it('changes nothing when it is opened', () => {
        const answer = GET(ask('?key=a%2Bb'));
        expect(answer.status).toBe(303);
        expect(answer.headers.get('location')).toBe(
            '/afmelden/?key=a%2Bb&kind=review',
        );
        expect(sendRefusal).not.toHaveBeenCalled();
    });

    it('does not know a link without a key', async () => {
        expect((await POST(ask(''))).status).toBe(404);
        expect(sendRefusal).not.toHaveBeenCalled();
    });

    it.each([
        [{ code: ProblemCode.NotFound, values: {} }, 404],
        [{ code: ProblemCode.Busy, values: {} }, 503],
        [
            {
                code: ProblemCode.TooManyAttempts,
                values: { limit: 'measuring_refusal', waitSeconds: 60 },
            },
            429,
        ],
    ])('answers %o with %s', async (problem, status) => {
        sendRefusal.mockResolvedValue(problem);
        const answer = await POST(ask('?key=a'));
        expect(answer.status).toBe(status);
        expect(answer.headers.get('cache-control')).toBe('no-store');
    });
});
