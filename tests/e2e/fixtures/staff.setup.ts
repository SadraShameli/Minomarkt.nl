import { PickupTimeState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import {
    type APIRequestContext,
    expect,
    type PlaywrightWorkerArgs,
    test as setup,
} from '@playwright/test';

import { makePerson, signInByCall } from '../access/own-staff.ts';
import { closeDay, readGroup, saveGroup } from '../settings/settings-page.ts';
import { useTestKey } from './mollie-key.ts';
import { showNewsletterForm } from './newsletter-form.ts';
import { MEDUSA_ADDRESSES } from './own-programs.ts';
import { sessionFile, signInAtSite, STAFF_NAMES } from './staff.ts';
import { openStore, type Store } from './store.ts';

const LEAST_TIMES = 3;
const ORDERS_PER_SLOT = 15;

async function makeRoom(
    owner: APIRequestContext,
    playwright: PlaywrightWorkerArgs['playwright'],
): Promise<void> {
    const { content } = await readGroup(
        { request: owner },
        SettingGroup.Pickup,
    );
    await saveGroup({ request: owner }, SettingGroup.Pickup, {
        ...content,
        ordersPerSlot: ORDERS_PER_SLOT,
    });
    for (const address of MEDUSA_ADDRESSES) {
        const store = await openStore(playwright, address);
        await expect
            .poll(async () => (await store.settings()).pickup.ordersPerSlot)
            .toBe(ORDERS_PER_SLOT);
        await store.close();
    }
}

async function leaveNoLastTimes(
    owner: APIRequestContext,
    store: Store,
): Promise<void> {
    const { cartId } = await store.fillCart();
    const [first] = await store.pickupDays(cartId);
    const free =
        first?.times.filter(({ state }) => state === PickupTimeState.Free) ??
        [];
    if (first && free.length < LEAST_TIMES) {
        await closeDay({ request: owner }, first.day, 'Verzonnen sluiting');
    }
}

for (const role of Object.values(Role)) {
    setup(`${role} signs in`, async ({ playwright, request }) => {
        await signInByCall(
            { request },
            await makePerson(request, role, STAFF_NAMES[role]),
        );
        await signInAtSite(request);
        if (role === Role.Owner) {
            await useTestKey(request);
            await makeRoom(request, playwright);
            const store = await openStore(playwright);
            await leaveNoLastTimes(request, store);
            await store.close();
            await showNewsletterForm(request);
        }
        await request.storageState({ path: sessionFile(role) });
    });
}
