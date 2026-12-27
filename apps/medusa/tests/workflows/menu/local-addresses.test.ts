import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it } from 'vitest';

import { readEveryAddress } from '~/workflows/menu/local-addresses';

const ROWS = [
    { address: 'fries', is_current: true, locale: 'en', thing_id: 'dish_1' },
    { address: 'frytki', is_current: true, locale: 'pl', thing_id: 'dish_1' },
    { address: 'chips', is_current: false, locale: 'en', thing_id: 'dish_1' },
];

it('gives the address in every language, and what it was before', async () => {
    const scope = {
        resolve: () => ({ listLocalAddresses: async () => ROWS }),
    } as unknown as MedusaContainer;
    expect(await readEveryAddress(scope)).toEqual({
        current: { dish_1: { en: 'fries', pl: 'frytki' } },
        former: [{ address: 'chips', id: 'dish_1' }],
    });
});
