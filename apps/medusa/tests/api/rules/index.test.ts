import { globSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/medusa/tests/folders';
import { cleanAddress } from '@minomarkt/observability/scrub';
import { describe, expect, it } from 'vitest';

import { ADDRESS_WORDS, findRule, makeFinder } from '~/api/rules/index';
import { Access, Method } from '~/api/rules/types';
import type { Address, Rule } from '~/api/rules/types';

function open(method: Method, address: Address): Rule {
    return { address, method, role: Access.Owner };
}

const one = open(Method.Post, '/admin/products/:id');
const all = open(Method.Get, '/admin/products');
const me = open(Method.Get, '/admin/users/me');
const user = open(Method.Get, '/admin/users/:id');

const closed: readonly Address[] = [
    '/admin/products/export',
    '/admin/products/:product_id',
];

const find = makeFinder([{ closed, rules: [user, all] }, { rules: [one, me] }]);

const API = path.join(SOURCE_FOLDER, 'api');

describe('the words that a report may name', () => {
    it('are all folders of the addresses', () => {
        const places = globSync('**/route.ts', { cwd: API }).map(
            (file) => `/${path.dirname(file)}`,
        );
        expect(places.length).toBeGreaterThan(100);
        for (const place of places) {
            expect(cleanAddress(place, ADDRESS_WORDS)).toBe(place);
        }
    });

    it('leave out what stands in the place of a parameter', () => {
        expect(
            cleanAddress('/admin/shop/customers/cus_1/orders', ADDRESS_WORDS),
        ).toBe('/admin/shop/customers/*/orders');
    });
});

describe('makeFinder', () => {
    it.each([
        ['GET', '/admin/products', all],
        ['HEAD', '/admin/products', all],
        ['GET', '/admin/products/', all],
        ['GET', '/ADMIN/Products', all],
        ['POST', '/admin/products/prod_1', one],
        ['GET', '/admin/users/me', me],
        ['GET', '/admin/users/user_1', user],
    ])('finds the rule of %s %s', (method, address, rule) => {
        expect(find(method, address)).toBe(rule);
    });

    it.each([
        ['DELETE', '/admin/products'],
        ['PUT', '/admin/products/prod_1'],
        ['POST', '/admin/products/prod_1/variants'],
        ['GET', '/admin/orders'],
        ['GET', '/'],
    ])('has no rule for %s %s', (method, address) => {
        expect(find(method, address)).toBeNull();
    });

    it.each(['/admin/products/export', '/admin/products/EXPORT/'])(
        'keeps %s closed next to an open parameter',
        (address) => {
            expect(find('POST', address)).toBeNull();
        },
    );

    it('stops when two rules open one address', () => {
        const again = open(Method.Post, '/admin/products/:product');
        expect(() =>
            makeFinder([{ rules: [one] }, { rules: [again] }]),
        ).toThrow('Two rules open POST /admin/products/:product');
    });

    it('lets two methods share an address', () => {
        const remove = open(Method.Delete, '/admin/products/:id');
        const both = makeFinder([{ rules: [one] }, { rules: [remove] }]);
        expect(both('DELETE', '/admin/products/prod_1')).toBe(remove);
        expect(both('POST', '/admin/products/prod_1')).toBe(one);
    });
});

describe('findRule', () => {
    it.each([
        ['GET', '/admin/shop/me', Access.SettingUp],
        ['POST', '/admin/shop/settings/hours', Access.Owner],
        ['GET', '/store/shop/settings', Access.Site],
        ['POST', '/internal/staff/check', Access.Site],
    ])('opens %s %s for %s', (method, address, role) => {
        expect(findRule(method, address)?.role).toBe(role);
    });

    it.each(['/', '/admin', '/store', '/internal', '/admin/shop'])(
        'keeps %s closed',
        (address) => {
            expect(findRule('GET', address)).toBeNull();
        },
    );
});
