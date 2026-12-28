import { defineRouteConfig } from '@medusajs/admin-sdk';

import { OwnerPage } from '~/admin/components/settings/owner-page';
import { STAFF_LIST } from '~/admin/components/staff/read-staff';
import { StaffPage } from '~/admin/components/staff/staff-page';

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
