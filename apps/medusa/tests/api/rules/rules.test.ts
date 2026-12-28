import { describe, expect, it } from 'vitest';

import { findRule } from '~/api/rules/index';
import { Access } from '~/api/rules/types';

describe('what stays closed', () => {
    it.each([
        ['POST', '/admin/orders/export'],
        ['POST', '/admin/products/batch'],
        ['POST', '/admin/products/export'],
        ['POST', '/admin/products/import'],
        ['POST', '/admin/products/imports'],
        ['POST', '/admin/products/imports/one/confirm'],
        ['POST', '/admin/customers/export'],
        ['POST', '/admin/inventory-items/export'],
        ['POST', '/admin/inventory-items/item_1/location-levels/batch'],
        ['POST', '/admin/orders/order_1/archive'],
        ['POST', '/admin/orders/order_1/cancel'],
        ['POST', '/admin/payments/pay_1/refund'],
        ['POST', '/admin/payments/pay_1/capture'],
        ['POST', '/admin/payment-collections'],
        ['POST', '/admin/draft-orders'],
        ['POST', '/admin/layouts/order.list/configuration'],
        ['DELETE', '/admin/layouts/order.list/configuration'],
        ['POST', '/admin/layouts/configurations'],
        ['GET', '/admin/invites'],
        ['POST', '/admin/invites'],
        ['GET', '/admin/invites/invite_1'],
        ['DELETE', '/admin/invites/invite_1'],
        ['POST', '/admin/invites/invite_1/resend'],
        ['POST', '/admin/users/user_1'],
        ['DELETE', '/admin/users/user_1'],
        ['GET', '/admin/uploads/file_1'],
        ['POST', '/admin/translations/settings/batch'],
        ['GET', '/admin/cloud/announcements'],
        ['GET', '/rbac/roles'],
        ['POST', '/auth/emailpass/user'],
        ['GET', '/auth/user/emailpass'],
        ['GET', '/auth/customer/providers'],
        ['POST', '/auth/customer/emailpass'],
        ['POST', '/auth/customer/emailpass/register'],
        ['POST', '/auth/customer/emailpass/reset-password'],
        ['POST', '/auth/customer/emailpass/update'],
        ['GET', '/auth/customer/google/callback'],
        ['POST', '/auth/verification/request'],
        ['POST', '/auth/verification/confirm'],
        ['POST', '/hooks/payment/mollie'],
        ['GET', '/cloud/auth'],
        ['POST', '/store/carts'],
        ['POST', '/store/carts/cart_1/promotions'],
        ['GET', '/store/orders/order_1'],
        ['POST', '/store/customers'],
        ['POST', '/store/search'],
        ['GET', '/store/shipping-options'],
        ['GET', '/store/collections'],
        ['GET', '/static/file.csv'],
    ])('%s %s', (method, address) => {
        expect(findRule(method, address)).toBeNull();
    });
});

describe('what is open', () => {
    it.each([
        ['GET', '/admin/users/me', Access.SettingUp],
        ['GET', '/admin/layouts/order.list/configuration', Access.SettingUp],
        ['GET', '/admin/layouts/configurations', Access.SettingUp],
        ['GET', '/admin/users/user_1/auth-providers', Access.Owner],
        ['GET', '/api/media/file/soep.webp', Access.Open],
        ['POST', '/admin/users/me', Access.Staff],
        ['GET', '/admin/translations/entities', Access.Owner],
        ['POST', '/admin/translations/batch', Access.Owner],
        ['POST', '/admin/invites/accept', Access.Invited],
        ['GET', '/admin/stores', Access.SettingUp],
        ['GET', '/admin/orders/order_1', Access.Staff],
        ['GET', '/admin/products/prod_1/variants/variant_1', Access.Staff],
        ['GET', '/admin/customers', Access.Staff],
        ['GET', '/admin/users', Access.Owner],
        ['GET', '/admin/users/user_1', Access.Owner],
        ['GET', '/admin/payments/payment-providers', Access.Owner],
        ['GET', '/admin/price-lists', Access.Owner],
        ['GET', '/admin/promotions', Access.Owner],
        ['GET', '/admin/api-keys', Access.Owner],
        ['POST', '/auth/user/emailpass', Access.StaffSignIn],
        ['POST', '/auth/mfa/challenges/one/verify', Access.StaffSignIn],
        ['DELETE', '/auth/session', Access.StaffSignIn],
        ['GET', '/store/shop/menu', Access.Site],
        ['GET', '/store/customers/me', Access.Customer],
        ['DELETE', '/store/customers/me/addresses/one', Access.Customer],
        ['GET', '/internal/photos', Access.Site],
        ['GET', '/store/shop/cart/one/checkout', Access.GuestOrCustomer],
        ['GET', '/health', Access.Open],
    ])('%s %s for %s', (method, address, role) => {
        expect(findRule(method, address)?.role).toBe(role);
    });

    it.each(['/admin/orders/order_1', '/admin/customers/cus_1'])(
        'counts %s as a view of personal data',
        (address) => {
            expect(findRule('GET', address)).toMatchObject({ view: true });
        },
    );
});
