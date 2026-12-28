import { expect, it, vi } from 'vitest';

import { leavePageOutOfMemory } from '~/server/incomplete-page';

const { asked, keepAs } = vi.hoisted(() => ({
    asked: [] as string[],
    keepAs: vi.fn(),
}));

vi.mock('next/cache', () => ({
    io: () => {
        asked.push('io');
        return Promise.resolve();
    },
    unstable_cache: (
        read: () => Promise<unknown>,
        _name: string[],
        keeping: object,
    ) => {
        keepAs(keeping);
        return () => {
            asked.push('short life');
            return read();
        };
    },
}));

it('ends a page that misses an answer, and lets it be tried again soon', async () => {
    await leavePageOutOfMemory();
    expect(asked).toEqual(['short life', 'io']);
    expect(keepAs).toHaveBeenCalledExactlyOnceWith({ revalidate: 10 });
});
