import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { useStaff } from '~/admin/components/access/use-staff';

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
    '/settings/translations/add-locales',
    '/settings/translations/settings',
] as const;

const READ_BY_STAFF =
    /^\/(?:categories|inventory|product-options|products|settings\/product-tags)(?<item>\/.+)?$/;
const OFFER_FORM = /^\/price-lists\/(?:create|[^/]+\/(?:configuration|edit))$/;
const OFFER_FIELDS = [
    'form div:has(>[role="radiogroup"])',
    'form div:has(>[role="application"].shadow-elevation-card-rest)',
];
const MENU = 'button[aria-haspopup="menu"]';
const CUSTOMER_LIST = '/customers';
const ROW_MENU = `main td:last-child ${MENU}`;
const TRANSLATIONS = 'a[href*="/settings/translations"]';
const CHANGES = ['main a[href$="/create"]', 'main a[href$="/organize"]'];

function closedForStaff(pathname: string): string[] {
    const page = READ_BY_STAFF.exec(pathname);
    if (page === null) {
        return [TRANSLATIONS];
    }
    return [
        TRANSLATIONS,
        ...CHANGES,
        page.groups?.item === undefined ? `main td ${MENU}` : `main ${MENU}`,
    ];
}

export default function HiddenButtons() {
    const { t } = useTranslation('translation');
    const { isOwner } = useStaff();
    const { pathname } = useLocation();
    const customize = JSON.stringify(t('layout.customizeLayout'));
    const hidden = [
        ...CLOSED_PAGES.map((page) => `a[href*="${page}"]`),
        `button[aria-label=${customize}]`,
        ...(OFFER_FORM.test(pathname) ? OFFER_FIELDS : []),
        ...(pathname === CUSTOMER_LIST ? [ROW_MENU] : []),
        ...(isOwner ? [] : closedForStaff(pathname)),
    ];
    return <style>{`${hidden.join(',')}{display:none}`}</style>;
}

export const config = defineWidgetConfig({
    id: 'hidden-buttons',
    zone: 'topbar',
});
