import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/.well-known/change-password/route';
import { proxy } from '~/proxy';

const { SITE } = vi.hoisted(() => ({ SITE: 'https://shop.example.test' }));

vi.mock('next/server', async (load) => ({
    ...(await load<object>()),
    connection: () => Promise.resolve(),
}));
vi.mock('~/environment', () => ({
    environment: {
        CMS_ADDRESS: 'https://cms.example.test',
        SITE_ADDRESS: SITE,
        SITE_KEY: 'example-key',
    },
}));

describe('the address for password programs', () => {
    it('goes to the page with the password for now', async () => {
        const response = await GET();
        expect(response.status).toBe(307);
        expect(response.headers.get('location')).toBe(
            `${SITE}/account/bewerken/`,
        );
    });

    it.each(['/.well-known/change-password', '/.well-known/change-password/'])(
        'is reached at once at %s',
        async (path) => {
            const response = await proxy(new NextRequest(`${SITE}${path}`));
            expect(response.headers.get('x-middleware-next')).toBe('1');
            expect(response.headers.get('location')).toBeNull();
        },
    );
});
