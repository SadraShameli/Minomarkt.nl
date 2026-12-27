import { expect, it, vi } from 'vitest';

import { GET } from '~/app/internal/search-pages/route';

const { readSearchPages } = vi.hoisted(() => ({ readSearchPages: vi.fn() }));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/server/content/search-pages', () => ({ readSearchPages }));

it('hands the pages to Medusa and lets nobody keep them', async () => {
    readSearchPages.mockResolvedValue([{ id: 'pages-1' }]);
    const answer = await GET();
    expect(answer.headers.get('cache-control')).toBe('no-store');
    await expect(answer.json()).resolves.toEqual([{ id: 'pages-1' }]);
});
