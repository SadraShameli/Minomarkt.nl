import { defineRouteConfig } from '@medusajs/admin-sdk';

import { StatusPage } from '~/admin/components/status/status-page';

export default function StatusSettingsPage() {
    return <StatusPage />;
}

export const config = defineRouteConfig({
    label: 'status.title',
    rank: 4,
    translationNs: 'settings',
});
