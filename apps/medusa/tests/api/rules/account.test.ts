import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/medusa/tests/folders';
import { LimitName } from '@minomarkt/shared/limits';
import { describe, expect, it } from 'vitest';

import { account } from '~/api/rules/account';
import { findRule } from '~/api/rules/index';
import { Access } from '~/api/rules/types';

const API = path.join(SOURCE_FOLDER, 'api');
const HANDLER = /export async function (GET|POST|DELETE)\(/g;

const FOLDERS = [
    'store/shop/account/**',
    'store/shop/me',
    'store/shop/me/{claim,messages,orders,pickup-time,points}',
    'store/shop/orders/*/again',
    'store/shop/postcode',
    'store/shop/privacy',
    'store/shop/privacy/confirm',
];

const routes = FOLDERS.flatMap((folder) =>
    globSync(`${folder}/route.ts`, { cwd: API }).flatMap((file) => {
        const address = `/${path.dirname(file).replaceAll(/\[(\w+)\]/g, ':$1')}`;
        const code = readFileSync(path.join(API, file), 'utf8');
        return [...code.matchAll(HANDLER)].map(
            ([, method = '']) => `${method} ${address}`,
        );
    }),
);

function ruleOf(method: string, address: string) {
    return account.rules.find(
        (rule) => rule.method === method && rule.address === address,
    );
}

describe('the addresses of an account', () => {
    it('have one rule per route, and no rule without a route', () => {
        const rules = account.rules.map(
            ({ address, method }) => `${method} ${address}`,
        );
        expect(rules.toSorted()).toEqual(routes.toSorted());
    });

    it('need a customer wherever something of one is read', () => {
        const open = account.rules
            .filter(({ role }) => role !== Access.Customer)
            .map(({ address }) => address);
        expect(open.toSorted()).toEqual([
            '/store/shop/account/email/confirm',
            '/store/shop/account/email/undo',
            '/store/shop/account/google/finish',
            '/store/shop/account/google/start',
            '/store/shop/account/link',
            '/store/shop/account/link/look',
            '/store/shop/account/link/use',
            '/store/shop/account/password',
            '/store/shop/account/password/set',
            '/store/shop/account/sign-in',
            '/store/shop/orders/:id/again',
            '/store/shop/postcode',
            '/store/shop/privacy/confirm',
        ]);
    });

    it.each([
        [
            'account/sign-in',
            [
                LimitName.LoginIp,
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
            ],
        ],
        [
            'account/link',
            [
                LimitName.MagicLinkIp,
                LimitName.MagicLinkIpDay,
                LimitName.MagicLinkEmail,
                LimitName.MagicLinkEmailTotal,
            ],
        ],
        [
            'account/password',
            [
                LimitName.LostPasswordIp,
                LimitName.MagicLinkIpDay,
                LimitName.LostPasswordIdentifier,
                LimitName.LostPasswordIdentifierTotal,
            ],
        ],
        [
            'account/password/change',
            [
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
                LimitName.PasswordChange,
            ],
        ],
        [
            'account/email',
            [
                LimitName.EmailChange,
                LimitName.MagicLinkEmail,
                LimitName.MagicLinkEmailTotal,
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
            ],
        ],
        ['account/google/finish', [LimitName.GoogleSignInIp]],
        [
            'me/claim',
            [LimitName.MagicLinkEmail, LimitName.MagicLinkEmailTotal],
        ],
        ['orders/:id/again', [LimitName.Reorder]],
        ['privacy', [LimitName.SiteForm, LimitName.MagicLinkEmailTotal]],
    ])('%s counts what the contract names', (address, limits) => {
        expect(ruleOf('POST', `/store/shop/${address}`)?.limit).toEqual(limits);
    });

    it('stay closed without a rule', () => {
        expect(findRule('POST', '/store/shop/account')).toBeNull();
        expect(findRule('GET', '/store/shop/account/link')).toBeNull();
        expect(findRule('POST', '/auth/customer/emailpass')).toBeNull();
        expect(
            findRule('POST', '/auth/customer/sign-in-link/register'),
        ).toBeNull();
        expect(findRule('GET', '/auth/customer/google/callback')).toBeNull();
    });
});
