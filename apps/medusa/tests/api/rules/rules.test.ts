import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { findRule } from '~/api/rules/index';
import { medusaAdmin } from '~/api/rules/medusa-admin';
import { medusaAuth } from '~/api/rules/medusa-auth';
import { medusaStore } from '~/api/rules/medusa-store';
import { Access } from '~/api/rules/types';

const HANDLER = /exports\.(GET|POST|PUT|PATCH|DELETE) = /g;

const HEALTH = 'GET /health';

function rowOf(method: string, address: string): string {
    return `${method} ${address.replaceAll(/:\w+/g, ':')}`;
}

function readRoutes(folder: string): readonly string[] {
    return readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name === 'route.js')
        .flatMap((entry) => {
            const address = path
                .relative(folder, entry.parentPath)
                .split(path.sep)
                .map((segment) => segment.replace(/^\[(\w+)\]$/, ':$1'))
                .join('/');
            const code = readFileSync(
                path.join(entry.parentPath, entry.name),
                'utf8',
            );
            const methods = [...code.matchAll(HANDLER)].map(
                ([, method]) => method ?? '',
            );
            if (methods.length === 0) {
                throw new Error(`No method found in the route /${address}`);
            }
            return methods.map((method) => rowOf(method, `/${address}`));
        });
}

const medusa = createRequire(__filename).resolve(
    '@medusajs/medusa/package.json',
);
const cloud = createRequire(medusa).resolve('@medusajs/cloud/package.json');

const routes = [
    ...readRoutes(path.join(path.dirname(medusa), 'dist/api')),
    ...readRoutes(path.join(path.dirname(cloud), '.medusa/server/src/api')),
];

const lists = [medusaAdmin, medusaAuth, medusaStore];

const open = lists.flatMap(({ rules }) =>
    rules.map(({ address, method }) => rowOf(method, address)),
);

const closed = lists.flatMap(({ closed: addresses = [] }) =>
    addresses.flatMap(({ address, methods }) =>
        methods.map((method) => rowOf(method, address)),
    ),
);

function signInRow(row: string): string {
    return row
        .replace('/auth/user/emailpass', '/auth/:/:')
        .replace('/auth/user/providers', '/auth/:/providers');
}

describe("the lists of Medusa's own addresses", () => {
    it('finds the routes of the installed Medusa', () => {
        expect(routes.length).toBeGreaterThan(300);
        for (const start of ['/admin/', '/auth/', '/rbac/', '/store/']) {
            expect(routes.some((row) => row.includes(` ${start}`))).toBe(true);
        }
    });

    it('names every address of the installed Medusa', () => {
        const named = new Set([...open, ...closed]);
        expect(routes.filter((row) => !named.has(row))).toEqual([]);
    });

    it('names no address that Medusa no longer has', () => {
        const known = new Set([...routes, HEALTH]);
        expect(closed.filter((row) => !known.has(row))).toEqual([]);
        expect(open.filter((row) => !known.has(signInRow(row)))).toEqual([]);
    });

    it('names each address once', () => {
        const rows = [...open, ...closed];
        expect(
            rows.filter((row, place) => rows.indexOf(row) !== place),
        ).toEqual([]);
    });
});

describe('what stays closed', () => {
    it.each([
        ['POST', '/admin/orders/export'],
        ['POST', '/admin/products/export'],
        ['POST', '/admin/products/import'],
        ['POST', '/admin/products/imports'],
        ['POST', '/admin/products/imports/one/confirm'],
        ['POST', '/admin/customers/export'],
        ['POST', '/admin/inventory-items/export'],
        ['POST', '/admin/orders/order_1/archive'],
        ['POST', '/admin/payments/pay_1/capture'],
        ['POST', '/admin/payment-collections'],
        ['POST', '/admin/draft-orders'],
        ['POST', '/admin/layouts/order.list/configuration'],
        ['DELETE', '/admin/layouts/order.list/configuration'],
        ['POST', '/admin/layouts/configurations'],
        ['GET', '/admin/uploads/file_1'],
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
        ['POST', '/admin/invites/accept', Access.Invited],
        ['GET', '/admin/stores', Access.SettingUp],
        ['GET', '/admin/orders/order_1', Access.Staff],
        ['GET', '/admin/products/prod_1/variants/variant_1', Access.Staff],
        ['GET', '/admin/customers', Access.Staff],
        ['GET', '/admin/users', Access.Owner],
        ['GET', '/admin/invites', Access.Owner],
        ['GET', '/admin/payments/payment-providers', Access.Owner],
        ['GET', '/admin/price-lists', Access.Owner],
        ['GET', '/admin/promotions', Access.Owner],
        ['GET', '/admin/api-keys', Access.Owner],
        ['POST', '/auth/user/emailpass', Access.StaffSignIn],
        ['POST', '/auth/mfa/challenges/one/verify', Access.StaffSignIn],
        ['DELETE', '/auth/session', Access.StaffSignIn],
        ['GET', '/store/products/prod_1', Access.Site],
        ['GET', '/store/customers/me', Access.Customer],
        ['DELETE', '/store/customers/me/addresses/one', Access.Customer],
        ['GET', '/internal/photos', Access.Site],
        ['GET', '/store/shop/pickup', Access.GuestOrCustomer],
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
