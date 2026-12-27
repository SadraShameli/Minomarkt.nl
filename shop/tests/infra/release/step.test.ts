import { ShopMode } from '@minomarkt/shared/mode';
import { describe, expect, it } from 'vitest';

import { WORKER_STATE } from '@minomarkt/medusa/src/jobs/worker-state';
import {
    findFault,
    readPagePaths,
    WORKER_STATE_KEY,
} from '@minomarkt/infra/release/step';

describe('the look at the shop', () => {
    const good = { database: true, mode: ShopMode.Live, redis: true };

    it('accepts the wanted mode', () => {
        expect(findFault(good, ShopMode.Live)).toBeNull();
        expect(findFault({ mode: ShopMode.Live }, ShopMode.Live)).toBeNull();
    });

    it.each([
        [{ ...good, mode: ShopMode.Test }, 'mode test'],
        [{ ...good, database: false }, 'database'],
        [{ ...good, redis: false }, 'Redis'],
    ])('finds the fault in %j', (state, fault) => {
        expect(findFault(state, ShopMode.Live)).toContain(fault);
    });

    it('reads the note under the key of the job worker-state', () => {
        expect(WORKER_STATE_KEY).toBe(WORKER_STATE);
    });
});

it('opens every dish, package and category once', () => {
    const pages = [
        '/',
        '/contact/',
        '/pakketten/',
        '/pakketten/duo/',
        '/product/soep/',
        '/product/soep/',
        '/product-category/soepen/',
    ];
    const sitemap = pages
        .map((path) => `<url><loc>https://shop.example.test${path}</loc></url>`)
        .join('\n');
    expect(readPagePaths(sitemap)).toEqual([
        '/pakketten/duo/',
        '/product/soep/',
        '/product-category/soepen/',
    ]);
});
