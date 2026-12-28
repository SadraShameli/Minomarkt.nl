import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it } from 'vitest';

import { readEveryAddress } from '~/workflows/menu/local-addresses';

const ROWS = [
    { address: 'fries', locale: 'en', thing_id: 'dish_1' },
    { address: 'frytki', locale: 'pl', thing_id: 'dish_1' },
];

it('gives the address in every language', async () => {
    const scope = {
        resolve: () => ({ listLocalAddresses: async () => ROWS }),
    } as unknown as MedusaContainer;
    expect(await readEveryAddress(scope)).toEqual({
        current: { dish_1: { en: 'fries', pl: 'frytki' } },
    });
});
