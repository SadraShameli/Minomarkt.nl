import { defineRouteConfig } from '@medusajs/admin-sdk';

import { OwnerPage } from '../../../components/settings/owner-page.tsx';
import { STAFF_LIST } from '../../../components/staff/read-staff.ts';
import { StaffPage } from '../../../components/staff/staff-page.tsx';

export default function StaffSettingsPage() {
    return (
        <OwnerPage address={STAFF_LIST}>
            <StaffPage />
        </OwnerPage>
    );
}

export const config = defineRouteConfig({
    label: 'staff.title',
    rank: 2,
    translationNs: 'settings',
});
