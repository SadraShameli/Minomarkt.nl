import { expect, it, vi } from 'vitest';

import manifest from '~/app/manifest';

const { readSite } = vi.hoisted(() => ({ readSite: vi.fn() }));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/server/content/site', () => ({ readSite }));

it('names the shop, with the icon of the content', async () => {
    readSite.mockResolvedValue({
        icon: { address: '/api/media/file/icoon.webp' },
    });
    expect(await manifest()).toMatchObject({
        icons: [{ sizes: 'any', src: '/api/media/file/icoon.webp' }],
        name: 'Mino Grill & Toast',
        start_url: '/',
    });
});

it('has no icon when the content has none', async () => {
    readSite.mockResolvedValue({ icon: null });
    expect(await manifest()).toMatchObject({ icons: [] });
});
