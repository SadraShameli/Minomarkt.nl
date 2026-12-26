import { defineRouteConfig } from '@medusajs/admin-sdk';

import { StatusPage } from '../../../components/status/status-page.tsx';

export default function StatusSettingsPage() {
    return <StatusPage />;
}

export const config = defineRouteConfig({
    label: 'status.title',
    rank: 4,
    translationNs: 'settings',
});
