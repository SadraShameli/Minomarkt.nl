import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { LimitName } from '@minomarkt/shared/limits';
import { describe, expect, it } from 'vitest';

import { findRule } from '~/api/rules/index';
import { Access } from '~/api/rules/types';

const SHOP = path.join(__dirname, '../../../src/api/store/shop');
const HANDLER = /export async function (GET|POST|DELETE)\(/g;

const EXPECTED: Readonly<
    Record<string, readonly [Access, readonly LimitName[]]>
> = {
    'GET /store/shop/cart/:id/checkout': [
        Access.GuestOrCustomer,
        [LimitName.PickupSlots],
    ],
    'GET /store/shop/orders/:id': [Access.GuestOrCustomer, []],
    'GET /store/shop/pickup': [Access.GuestOrCustomer, [LimitName.PickupSlots]],
    'GET /store/shop/status': [Access.Site, []],
    'POST /store/shop/cart/:id/details': [
        Access.GuestOrCustomer,
        [LimitName.CartChange],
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
    'POST /store/shop/orders/:id/review-question': [Access.GuestOrCustomer, []],
    'POST /store/shop/orders/:id/way': [
        Access.GuestOrCustomer,
        [LimitName.Reorder],
    ],
    'POST /store/shop/orders/:id/withdraw': [
        Access.GuestOrCustomer,
        [LimitName.SiteForm],
    ],
};

const OF_OTHER_PARTS = new Set(['/orders/:id/again', '/orders/:id/receipt']);

const FOLDERS = [
    'cart/[id]/checkout',
    'cart/[id]/details',
    'cart/[id]/place',
    'orders',
    'pickup',
    'status',
];

const files = FOLDERS.flatMap((folder) =>
    readdirSync(path.join(SHOP, folder), {
        recursive: true,
        withFileTypes: true,
    }),
).filter((entry) => entry.isFile() && entry.name === 'route.ts');

const routes = files.flatMap((file) => {
    const address = path
        .relative(SHOP, file.parentPath)
        .split(path.sep)
        .map((part) => part.replace(/^\[(\w+)\]$/, ':$1'))
        .join('/');
    const code = readFileSync(path.join(file.parentPath, file.name), 'utf8');
    return OF_OTHER_PARTS.has(`/${address}`)
        ? []
        : [...code.matchAll(HANDLER)].map(
              ([, method]) => `${method} /store/shop/${address}`,
          );
});

describe('the addresses of the checkout and of an order', () => {
    it('finds them all', () => {
        expect(routes.length).toBeGreaterThanOrEqual(10);
    });

    it.each(routes)('%s has its role and its limit', (route) => {
        const [method = '', address = ''] = route.split(' ', 2);
        const rule = findRule(method, address.replaceAll(/:\w+/g, '1042'));
        expect([rule?.role, rule?.limit ?? []]).toEqual(EXPECTED[route]);
    });
});
