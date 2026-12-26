import { defineRouteConfig } from '@medusajs/admin-sdk';

import { LogPage } from '../../../components/log/log-page.tsx';
import { LOG } from '../../../components/log/read-log.ts';
import { OwnerPage } from '../../../components/settings/owner-page.tsx';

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
