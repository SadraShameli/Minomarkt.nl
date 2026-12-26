import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { useTranslation } from 'react-i18next';

const CLOSED_PAGES = [
    '/customers/create',
    '/customers/export',
    '/inventory/create',
    '/inventory/export',
    '/orders/export',
    '/products/create',
    '/products/export',
    '/products/import',
];

export default function HiddenButtons() {
    const { t } = useTranslation('translation');
    const customize = JSON.stringify(t('layout.customizeLayout'));
    const hidden = [
        ...CLOSED_PAGES.map((page) => `a[href*="${page}"]`),
        `button[aria-label=${customize}]`,
    ];
    return <style>{`${hidden.join(',')}{display:none}`}</style>;
}

export const config = defineWidgetConfig({
    id: 'hidden-buttons',
    zone: 'topbar',
});
