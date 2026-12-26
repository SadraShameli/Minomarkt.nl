import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { LimitName } from '@minomarkt/shared/limits';
import { describe, expect, it } from 'vitest';

import { findRule } from '../../../src/api/rules/index.ts';
import { Access } from '../../../src/api/rules/types.ts';

const SHOP = join(import.meta.dirname, '../../../src/api/store/shop');
const HANDLER = /export async function (GET|POST|DELETE)\(/g;

const EXPECTED: Readonly<
    Record<string, readonly [Access, readonly LimitName[]]>
> = {
    'GET /store/shop/orders/:id': [Access.GuestOrCustomer, []],
    'GET /store/shop/pickup': [
        Access.GuestOrCustomer,
        [LimitName.PickupSlots],
    ],
    'GET /store/shop/status': [Access.Site, []],
    'POST /store/shop/cart/:id/details': [
        Access.GuestOrCustomer,
        [LimitName.AjaxCart],
    ],
    'POST /store/shop/cart/:id/place': [
        Access.GuestOrCustomer,
        [LimitName.CheckoutSubmit],
    ],
    'POST /store/shop/orders/:id/cancel': [
        Access.GuestOrCustomer,
        [LimitName.Reorder],
    ],
    'POST /store/shop/orders/:id/change': [
        Access.GuestOrCustomer,
        [LimitName.Reorder],
    ],
    'POST /store/shop/orders/:id/pay': [
        Access.GuestOrCustomer,
        [LimitName.Reorder],
    ],
    'POST /store/shop/orders/:id/returned': [Access.GuestOrCustomer, []],
    'POST /store/shop/orders/:id/review-question': [
        Access.GuestOrCustomer,
        [],
    ],
    'POST /store/shop/orders/:id/way': [
        Access.GuestOrCustomer,
        [LimitName.Reorder],
    ],
    'POST /store/shop/orders/:id/withdraw': [
        Access.GuestOrCustomer,
        [LimitName.SiteForm],
    ],
};

const OF_OTHER_PARTS = ['/orders/:id/again', '/orders/:id/receipt'];

const FOLDERS = [
    'cart/[id]/details',
    'cart/[id]/place',
    'orders',
    'pickup',
    'status',
];

const files = FOLDERS.flatMap((folder) =>
    readdirSync(join(SHOP, folder), { recursive: true, withFileTypes: true }),
).filter((entry) => entry.isFile() && entry.name === 'route.ts');

const routes = files.flatMap((file) => {
    const path = relative(SHOP, file.parentPath)
        .split(sep)
        .map((part) => part.replace(/^\[(\w+)\]$/, ':$1'))
        .join('/');
    const code = readFileSync(join(file.parentPath, file.name), 'utf8');
    return OF_OTHER_PARTS.includes(`/${path}`)
        ? []
        : [...code.matchAll(HANDLER)].map(
              ([, method]) => `${method} /store/shop/${path}`,
          );
});

describe('the addresses of the checkout and of an order', () => {
    it('finds them all', () => {
        expect(routes.length).toBeGreaterThanOrEqual(10);
    });

    it.each(routes)('%s has its role and its limit', (route) => {
        const [method = '', address = ''] = route.split(' ');
        const rule = findRule(method, address.replaceAll(/:\w+/g, '1042'));
        expect([rule?.role, rule?.limit ?? []]).toEqual(EXPECTED[route]);
    });
});
