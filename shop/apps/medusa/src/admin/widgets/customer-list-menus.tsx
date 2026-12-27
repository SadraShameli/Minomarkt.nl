import { defineWidgetConfig } from '@medusajs/admin-sdk';

const ROW_MENU = 'td:last-child button[aria-haspopup="menu"]';

export default function CustomerListMenus() {
    return <style>{`${ROW_MENU}{display:none}`}</style>;
}

export const config = defineWidgetConfig({
    id: 'customer-list-menus',
    zone: 'customer.list',
});
