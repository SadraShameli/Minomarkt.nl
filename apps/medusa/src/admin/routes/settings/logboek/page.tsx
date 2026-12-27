import { defineRouteConfig } from '@medusajs/admin-sdk';

import { LogPage } from '~/admin/components/log/log-page';
import { LOG } from '~/admin/components/log/read-log';
import { OwnerPage } from '~/admin/components/settings/owner-page';

export default function LogSettingsPage() {
    return (
        <OwnerPage address={LOG}>
            <LogPage />
        </OwnerPage>
    );
}

export const config = defineRouteConfig({
    label: 'log.title',
    rank: 3,
    translationNs: 'settings',
});
