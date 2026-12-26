import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useTranslation } from 'react-i18next';

import { useStaff } from '../components/access/use-staff.ts';

export const CLOSED_PAGES = [
    '/campaigns/create',
    '/customer-groups/create',
    '/customers/create',
    '/customers/export',
    '/inventory/create',
    '/inventory/export',
    '/orders/export',
    '/product-options/create',
    '/products/create',
    '/products/export',
    '/products/import',
    '/reservations/create',
    '/settings/locations/create',
    '/settings/locations/shipping-option-types/create',
    '/settings/locations/shipping-profiles/create',
    '/settings/product-types/create',
    '/settings/publishable-api-keys/create',
    '/settings/refund-reasons/create',
    '/settings/regions/create',
    '/settings/sales-channels/create',
    '/settings/secret-api-keys/create',
    '/settings/tax-regions/create',
] as const;

export const OWNER_PAGES = [
    '/categories/create',
    '/categories/organize',
    '/price-lists/create',
    '/promotions/create',
    '/settings/product-tags/create',
    '/settings/users/invite',
] as const;

export default function HiddenButtons() {
    const { isOwner } = useStaff();
    const { t } = useTranslation('translation');
    const pages = [...CLOSED_PAGES, ...(isOwner ? [] : OWNER_PAGES)];
    const customize = JSON.stringify(t('layout.customizeLayout'));
    const hidden = [
        ...pages.map((page) => `a[href*="${page}"]`),
        `button[aria-label=${customize}]`,
    ];
    return <style>{`${hidden.join(',')}{display:none}`}</style>;
}

export const config = defineWidgetConfig({
    id: 'hidden-buttons',
    zone: 'topbar',
});
