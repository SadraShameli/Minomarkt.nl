import { test as setup } from '@playwright/test';

import {
    sessionFile,
    signInAtSite,
    signInStaff,
    StaffPerson,
} from './staff.ts';

for (const person of Object.values(StaffPerson)) {
    setup(`${person} signs in`, async ({ request }) => {
        await signInStaff(request, person);
        if (person === StaffPerson.Staff) {
            await signInAtSite(request);
        }
        await request.storageState({ path: sessionFile(person) });
    });
}
