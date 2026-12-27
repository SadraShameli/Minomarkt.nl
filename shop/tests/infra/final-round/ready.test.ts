import { packageManager } from '@minomarkt/shop/package.json';
import { expect, it } from 'vitest';

import { type Facts, findObstacles } from '@minomarkt/infra/final-round/ready';

const GIBIBYTE = 1024 ** 3;
const READY: Facts = {
    bun: packageManager.replace('bun@', ''),
    currentShop: true,
    diskBytes: 100 * GIBIBYTE,
    dockerBytes: 8 * GIBIBYTE,
    hour: 9,
    missingBrowsers: [],
    missingPrograms: [],
    missingSettings: [],
    roomGb: 12,
    userNumber: 1000,
    wantedRoomGb: 6,
};

it('has nothing to say when everything is there', () => {
    expect(findObstacles(READY)).toEqual([]);
});

it.each([
    [{ bun: '1.0.0' }, 'Bun is 1.0.0'],
    [{ dockerBytes: 3.8 * GIBIBYTE }, 'Docker heeft 3,8 GB geheugen'],
    [{ dockerBytes: null }, 'Docker draait niet'],
    [{ diskBytes: 5 * GIBIBYTE }, 'Er is 5,0 GB vrij'],
    [{ roomGb: 4.5 }, 'Er is ruimte voor 4,5 GB'],
    [{ userNumber: 1001 }, 'heeft nummer 1001'],
    [{ missingBrowsers: ['webkit'] }, 'De browser webkit'],
    [{ missingPrograms: ['k6'] }, 'Installeer k6'],
    [{ currentShop: false }, 'CURRENT_SHOP_FOLDER'],
    [
        { missingSettings: ['MOLLIE_TEST_KEY'] },
        'In .env.release ontbreekt MOLLIE_TEST_KEY',
    ],
    [{ hour: 5 }, 'Begin tussen'],
    [{ hour: 17 }, 'Begin tussen'],
])('says what is missing: %o', (change, line) => {
    const obstacles = findObstacles({ ...READY, ...change });

    expect(obstacles).toHaveLength(1);
    expect(obstacles[0]).toContain(line);
});
