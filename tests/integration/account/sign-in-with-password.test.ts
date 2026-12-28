import { SignedIn } from '@minomarkt/shared/shapes/sign-in';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress, PASSWORD } from './accounts.ts';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;
let customerId: string;
let lastVisitor = 0;

async function signIn(
    password: string,
    address = email,
    visitor = `198.51.100.${lastVisitor}`,
) {
    const response = await shop.ask('/store/shop/account/sign-in', {
        body: JSON.stringify({
            email: address,
            password,
            staySignedIn: true,
        }),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': visitor,
        },
        method: 'POST',
    });
    const answer: unknown = await response.json();
    return { answer, status: response.status };
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    lastVisitor += 1;
    email = newAddress();
    customerId = await accounts.makeAccount(email, false);
});

describe('signing in with a password', () => {
    it('1.4 opens the account, with spaces and capitals around it', async () => {
        await accounts.addPassword(email, customerId, PASSWORD);
        const { answer, status } = await signIn(
            ` ${PASSWORD} `,
            email.toUpperCase(),
        );
        expect(status).toBe(200);
        const { keepUntil, newAccount } = SignedIn.parse(answer);
        expect(newAccount).toBe(false);
        expect(keepUntil).not.toBeNull();
    });

    it('gives one answer for a wrong password, none at all and an unknown address', async () => {
        await accounts.addPassword(email, customerId, 'ander-woord');
        const wrong = await signIn(PASSWORD);
        const withoutPassword = newAddress();
        await accounts.makeAccount(withoutPassword, false);
        expect(await signIn(PASSWORD, withoutPassword)).toEqual(wrong);
        expect(wrong).toEqual({
            answer: { code: 'sign_in_failed', values: {} },
            status: 401,
        });
        expect(await signIn(PASSWORD, newAddress())).toEqual(wrong);
    });

    it('refuses the right one after five wrong ones of one visitor', async () => {
        await accounts.addPassword(email, customerId, PASSWORD);
        for (let wrong = 0; wrong < 5; wrong += 1) {
            expect((await signIn('ander-woord')).status).toBe(401);
        }
        expect(await signIn(PASSWORD)).toMatchObject({
            answer: {
                code: 'too_many_attempts',
                values: { limit: 'login_user' },
            },
            status: 429,
        });
        expect((await signIn(PASSWORD, email, '203.0.113.9')).status).toBe(200);
    });

    it('does not count the right one', async () => {
        await accounts.addPassword(email, customerId, PASSWORD);
        for (let right = 0; right < 7; right += 1) {
            expect((await signIn(PASSWORD)).status).toBe(200);
        }
    });
});
