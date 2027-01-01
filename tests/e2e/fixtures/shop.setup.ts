import { expect, test as setup } from '@playwright/test';

import { readSetting } from './settings.ts';
import { openStore } from './store.ts';

setup('the shop is filled, open and not live', async ({ playwright }) => {
    expect(['local', 'test']).toContain(readSetting('SHOP_MODE'));
    const store = await openStore(playwright);
    const { dishes } = await store.menu();
    expect(dishes, 'the data was moved to this shop').not.toEqual([]);
    const { orderingOn } = await store.status();
    expect(orderingOn, 'ordering is on').toBe(true);
    await store.close();
});
