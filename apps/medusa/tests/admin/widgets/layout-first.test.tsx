import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LayoutFirst, { PAGE_OF_ZONE } from '~/admin/widgets/layout-first';
import { LAYOUTS } from '~/api/rules/index';

const hooks = path.join(
    path.dirname(
        createRequire(__filename).resolve('@medusajs/dashboard/package.json'),
    ),
    'src/hooks/api/layouts.tsx',
);

const PAGES = /^(?:customer|order|product|promotion)\./;

const ask = vi.fn();
const hidden = () =>
    Array.from(document.querySelectorAll('style')).some(({ textContent }) =>
        textContent.includes('main{'),
    );

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('a page with an own layout', () => {
    it.each(['/orders/order_1', '/orders', '/products/prod_1'])(
        'is not drawn at %s before the layout is known',
        async (address) => {
            const { promise, resolve } = Promise.withResolvers<null>();
            ask.mockImplementation(async () => {
                await promise;
                return Response.json({});
            });
            showInDashboard(<LayoutFirst />, address);
            expect(hidden()).toBe(true);
            resolve(null);
            await waitFor(() => expect(hidden()).toBe(false));
        },
    );

    it('does not hold back the other pages', () => {
        ask.mockReturnValue(new Promise(() => undefined));
        showInDashboard(<LayoutFirst />, '/afhalen');
        expect(hidden()).toBe(false);
    });

    it('is drawn after all when the layout is not given', async () => {
        ask.mockResolvedValue(new Response(null, { status: 500 }));
        showInDashboard(<LayoutFirst />, '/orders/order_1');
        await waitFor(() => expect(hidden()).toBe(false));
    });
});

describe('the layouts', () => {
    it('are all asked ahead', () => {
        const zones = new Set(
            LAYOUTS.map(({ zone }) => zone).filter((zone) => PAGES.test(zone)),
        );
        expect(Object.keys(PAGE_OF_ZONE)).toEqual(
            expect.arrayContaining([...zones]),
        );
    });

    it('stand under the key of the dashboard', () => {
        const source = readFileSync(hooks, 'utf8');
        expect(source).toContain('LAYOUTS_QUERY_KEY = "layouts"');
        expect(source).toContain('[this.all, "configuration", zone]');
    });
});
