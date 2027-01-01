import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import {
    type APIRequestContext,
    expect,
    test as setup,
} from '@playwright/test';

import { makePerson, signInByCall } from '../access/own-staff.ts';
import { readGroup, saveGroup } from '../settings/settings-page.ts';
import { useTestKey } from './mollie-key.ts';
import { showNewsletterForm } from './newsletter-form.ts';
import { readSetting } from './settings.ts';
import { sessionFile, signInAtSite, STAFF_NAMES } from './staff.ts';
import { openStore } from './store.ts';

const MOST_ORDERS_PER_SLOT = 50;

setup('the shop is filled, open and not live', async ({ playwright }) => {
    expect(['local', 'test']).toContain(readSetting('SHOP_MODE'));
    const store = await openStore(playwright);
    const { dishes } = await store.menu();
    expect(dishes, 'the data was moved to this shop').not.toEqual([]);
    const { orderingOn } = await store.status();
    expect(orderingOn, 'ordering is on').toBe(true);
    await store.close();
});

async function makeRoom(owner: APIRequestContext): Promise<void> {
    const { content } = await readGroup(
        { request: owner },
        SettingGroup.Pickup,
    );
    await saveGroup({ request: owner }, SettingGroup.Pickup, {
        ...content,
        ordersPerSlot: MOST_ORDERS_PER_SLOT,
    });
}

for (const role of Object.values(Role)) {
    setup(`${role} signs in`, async ({ request }) => {
        await signInByCall(
            { request },
            await makePerson(request, role, STAFF_NAMES[role]),
        );
        await signInAtSite(request);
        if (role === Role.Owner) {
            await useTestKey(request);
            await makeRoom(request);
            await showNewsletterForm(request);
        }
        await request.storageState({ path: sessionFile(role) });
    });
}
