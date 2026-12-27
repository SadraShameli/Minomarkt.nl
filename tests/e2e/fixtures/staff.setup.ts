import { test as setup } from '@playwright/test';

import { sessionFile, signInStaff, StaffPerson } from './staff.ts';

for (const person of Object.values(StaffPerson)) {
    setup(`${person} signs in`, async ({ request }) => {
        await signInStaff(request, person);
        await request.storageState({ path: sessionFile(person) });
    });
}
