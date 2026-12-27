import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/internal/refresh/route';
import { CacheName } from '~/server/cache-names';

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));

vi.mock('next/cache', () => ({ revalidateTag }));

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
    revalidateTag.mockReset();
});

describe('refreshing', () => {
    it('clears names at once', async () => {
        const answer = await ask({ names: ['content', 'page:1'] });
        expect(answer.status).toBe(204);
        expect(revalidateTag.mock.calls).toEqual([
            ['content', { expire: 0 }],
            ['page:1', { expire: 0 }],
        ]);
    });

    it('clears everything', async () => {
        await ask({ all: true });
        expect(cleared()).toEqual(Object.values(CacheName));
    });

    it('knows what a dish and a setting clear', async () => {
        const content = {
            categoryIds: ['c'],
            dishIds: ['d'],
            packageIds: ['p'],
        };
        await ask({ content, event: 'shop.dish.changed' });
        expect(cleared()).toEqual([
            'menu',
            'dish:d',
            'package:p',
            'category:c',
        ]);
    });

    it.each([
        'no json',
        {},
        { names: [] },
        { names: ['order:1'] },
        { content: {}, event: 'shop.dish.changed' },
        { content: { orderId: 'o' }, event: 'shop.order.received' },
    ])('refuses %o', async (body) => {
        expect((await ask(body)).status).toBe(400);
        expect(revalidateTag).not.toHaveBeenCalled();
    });
});
