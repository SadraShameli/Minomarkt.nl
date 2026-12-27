import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
    Counter,
    countRan,
    findSilent,
    readRan,
    totalOf,
} from '@minomarkt/infra/final-round/counted';
import { SHOP_FOLDER } from '@minomarkt/infra/final-round/missing';

function specs(...statuses: readonly string[]) {
    return statuses.map((status) => ({ tests: [{ status }] }));
}

describe('the tests that ran', () => {
    it('are counted per file of Playwright, without the skipped ones', () => {
        const ran = countRan(Counter.Playwright, {
            suites: [
                {
                    file: 'cart/cart.spec.ts',
                    specs: specs('expected', 'skipped'),
                    suites: [
                        {
                            file: 'cart/cart.spec.ts',
                            specs: specs('unexpected', 'flaky'),
                        },
                    ],
                },
                { file: 'cart/cart.spec.ts', specs: specs('expected') },
                { file: 'menu/menu.spec.ts', specs: specs('skipped') },
            ],
        });

        expect(ran).toEqual({
            'tests/e2e/cart/cart.spec.ts': 4,
            'tests/e2e/menu/menu.spec.ts': 0,
        });
        expect(totalOf(ran)).toBe(4);
    });

    it('are counted per file of Vitest', () => {
        const statuses = ['passed', 'failed', 'pending', 'skipped', 'todo'];

        expect(
            countRan(Counter.Vitest, {
                testResults: [
                    {
                        assertionResults: statuses.map((status) => ({
                            status,
                        })),
                        name: join(SHOP_FOLDER, 'tests/money/one.test.ts'),
                    },
                ],
            }),
        ).toEqual({ 'tests/money/one.test.ts': 2 });
    });

    it('are none when the step left no list', () => {
        expect(totalOf(readRan(Counter.Vitest, '/nowhere.json'))).toBe(0);
    });
});

it('finds only files of which nothing ran anywhere', () => {
    expect(
        findSilent([{ one: 0, two: 0 }, { one: 3 }, { two: 0 }]),
    ).toEqual(['two']);
});
