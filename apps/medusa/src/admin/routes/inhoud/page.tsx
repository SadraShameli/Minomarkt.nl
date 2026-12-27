import { defineRouteConfig } from '@medusajs/admin-sdk';
import { PencilSquare } from '@medusajs/icons';

import { OpenContent } from '~/admin/components/access/open-content';

export default function ContentPage() {
    return <OpenContent />;
}

export const config = defineRouteConfig({
    icon: PencilSquare,
    label: 'content.menu',
    translationNs: 'access',
});
