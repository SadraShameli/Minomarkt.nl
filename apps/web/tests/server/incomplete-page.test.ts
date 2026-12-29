import { expect, it, vi } from 'vitest';

import { leavePageOutOfMemory } from '~/server/incomplete-page';

const { asked } = vi.hoisted(() => ({ asked: [] as unknown[] }));

vi.mock('next/cache', () => ({
    io: () => {
        asked.push('io');
        return Promise.resolve();
    },
    unstable_cache:
        (read: () => Promise<unknown>, _name: string[], keeping: object) =>
        () => {
            asked.push(keeping);
            return read();
        },
}));

it('ends a page that misses an answer, and lets it be tried again soon', async () => {
    await leavePageOutOfMemory();
    expect(asked).toEqual([{ revalidate: 10 }, 'io']);
});
