import { packageManager } from '@minomarkt/shop/package.json';
import { expect, it } from 'vitest';

import {
    MOLLIE_NAMES,
    TEST_SHOP_NAMES,
} from '@minomarkt/infra/final-round/parts';
import { type Facts, findObstacles } from '@minomarkt/infra/final-round/ready';

const GIBIBYTE = 1024 ** 3;
const names = [...MOLLIE_NAMES, ...TEST_SHOP_NAMES];
const READY: Facts = {
    bun: packageManager.replace('bun@', ''),
    currentShop: true,
    diskBytes: 100 * GIBIBYTE,
    dockerBytes: 8 * GIBIBYTE,
    hour: 9,
    missingBrowsers: [],
    missingImages: [],
    missingPrograms: [],
    testShop: Object.fromEntries(names.map((name) => [name, 'invented'])),
};

it('has nothing to say when everything is there', () => {
    expect(findObstacles(READY)).toEqual([]);
});

it.each([
    [{ bun: '1.0.0' }, 'Bun is 1.0.0'],
    [{ dockerBytes: 3.8 * GIBIBYTE }, 'Docker heeft 3,8 GB geheugen'],
    [{ dockerBytes: null }, 'Docker draait niet'],
    [{ diskBytes: 5 * GIBIBYTE }, 'Er is 5,0 GB vrij'],
    [{ missingImages: ['shop'] }, 'Het image shop'],
    [{ missingBrowsers: ['webkit'] }, 'De browser webkit'],
    [{ missingPrograms: ['k6'] }, 'Installeer k6'],
    [{ currentShop: false }, 'CURRENT_SHOP_FOLDER'],
    [{ testShop: null }, 'Er is geen .env.release'],
    [{ hour: 5 }, 'Begin tussen'],
    [{ hour: 17 }, 'Begin tussen'],
])('says what is missing: %o', (change, line) => {
    const obstacles = findObstacles({ ...READY, ...change });

    expect(obstacles).toHaveLength(1);
    expect(obstacles[0]).toContain(line);
});

it('names every setting that would fall back to the local shop', () => {
    expect(findObstacles({ ...READY, testShop: {} })).toEqual(
        names.map((name) => `In .env.release ontbreekt ${name}.`),
    );
});
