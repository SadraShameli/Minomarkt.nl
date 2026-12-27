import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/internal/refresh/route';
import { CacheName } from '~/server/cache-names';

const { after, forgetReadings, renewAddressBook, revalidateTag } = vi.hoisted(
    () => ({
        after: vi.fn(),
        forgetReadings: vi.fn(),
        renewAddressBook: vi.fn(),
        revalidateTag: vi.fn(),
    }),
);

vi.mock('next/cache', () => ({ revalidateTag }));
vi.mock('next/server', () => ({ after }));
vi.mock('~/server/keep', () => ({ forgetReadings }));
vi.mock('~/features/addresses/renew-address-book', () => ({
    renewAddressBook,
}));

function ask(body: unknown): Promise<Response> {
    return POST(
        new Request('http://site.example.test/internal/refresh', {
            body: typeof body === 'string' ? body : JSON.stringify(body),
            method: 'POST',
        }),
    );
}

function cleared(): unknown[] {
    return revalidateTag.mock.calls.map(([name]) => name as unknown);
}

beforeEach(() => {
    after.mockReset();
    revalidateTag.mockReset();
});

describe('refreshing', () => {
    it('makes names old, so nobody waits for the new answer', async () => {
        const answer = await ask({ names: ['content', 'page:1'] });
        expect(answer.status).toBe(204);
        expect(revalidateTag.mock.calls).toEqual([
            ['content', 'max'],
            ['page:1', 'max'],
        ]);
        expect(after).toHaveBeenCalledExactlyOnceWith(renewAddressBook);
    });

    it('lets nobody wait for what was asked before the change', async () => {
        await ask({ names: ['content'] });
        expect(forgetReadings).toHaveBeenCalledAfter(revalidateTag);
    });

    it('empties everything at once when that is asked', async () => {
        await ask({ all: true });
        expect(revalidateTag.mock.calls).toEqual(
            Object.values(CacheName).map((name) => [name, { expire: 0 }]),
        );
    });

    it('knows what a dish and a setting make old', async () => {
        const content = {
            categoryIds: ['c'],
            dishIds: ['d'],
            packageIds: ['p'],
        };
        await ask({ content, event: 'shop.dish.changed' });
        expect(cleared()).toEqual(['menu']);
        await ask({
            content: { fields: [], group: 'hours' },
            event: 'shop.settings.changed',
        });
        expect(cleared()).toEqual(['menu', 'settings', 'hours']);
    });

    it.each([
        'no json',
        {},
        { names: [] },
        { names: ['order:1'] },
        { names: ['dish:1'] },
        { content: {}, event: 'shop.dish.changed' },
        { content: { orderId: 'o' }, event: 'shop.order.received' },
    ])('refuses %o', async (body) => {
        expect((await ask(body)).status).toBe(400);
        expect(revalidateTag).not.toHaveBeenCalled();
        expect(after).not.toHaveBeenCalled();
    });
});
