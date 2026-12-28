import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/[locale]/(site)/afrekenen/bestelling-ontvangen/[number]/bon/route';

const { readReceipt } = vi.hoisted(() => ({ readReceipt: vi.fn() }));

vi.mock('~/server/shop', () => ({ readReceipt }));

function ask(question: string) {
    return GET(
        new NextRequest(
            `https://winkel.example.test/afrekenen/bestelling-ontvangen/1234/bon/${question}`,
        ),
        { params: Promise.resolve({ locale: 'nl', number: '1234' }) },
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the receipt of a customer', () => {
    it('is passed on as a PDF and never kept or found', async () => {
        readReceipt.mockResolvedValue(new Blob(['%PDF']));
        const answer = await ask('?code=geheim&document=doc_1');
        expect(readReceipt).toHaveBeenCalledExactlyOnceWith(
            { key: 'geheim', number: '1234' },
            'doc_1',
        );
        expect(answer.status).toBe(200);
        expect(answer.headers.get('content-type')).toBe('application/pdf');
        expect(answer.headers.get('cache-control')).toBe('no-store, private');
        expect(answer.headers.get('x-robots-tag')).toBe('noindex');
        expect(await answer.text()).toBe('%PDF');
    });

    it('asks with the account when there is no key', async () => {
        readReceipt.mockResolvedValue(new Blob(['%PDF']));
        await ask('');
        expect(readReceipt).toHaveBeenCalledWith(
            { key: null, number: '1234' },
            null,
        );
    });

    it.each([
        [ProblemCode.NotFound, 404],
        [ProblemCode.NotAllowed, 404],
        [ProblemCode.Busy, 503],
    ])('after %s answers %d', async (code, status) => {
        readReceipt.mockResolvedValue({ code, values: {} });
        const answer = await ask('?code=geheim');
        expect(answer.status).toBe(status);
        expect(answer.headers.get('cache-control')).toBe('no-store, private');
    });

    it.each([
        ['not_received', 404],
        ['render_failed', 503],
    ])('when it is %s answers %d', async (state, status) => {
        readReceipt.mockResolvedValue({
            code: ProblemCode.NotPossibleNow,
            values: { at: null, person: null, state },
        });
        expect((await ask('?code=geheim')).status).toBe(status);
    });
});
