import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    findPassword,
    moveOldPassword,
    type RightPassword,
} from '@minomarkt/medusa/src/workflows/account/password-identity';
import { SignedIn } from '@minomarkt/shared/shapes/sign-in';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress, OLD_PASSWORD } from './accounts.ts';

const fail = createStep('fail-after-moving', async (fails: boolean) => {
    if (fails) {
        throw new Error('invented fault');
    }
    return new StepResponse(null);
});

const moveAndFail = createWorkflow(
    'test-move-and-fail',
    (
        input: WorkflowData<{
            email: string;
            password: string;
            right: RightPassword;
        }>,
    ) => {
        const moved = moveOldPassword(input);
        fail(true);
        return new WorkflowResponse(moved);
    },
);

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;
let customerId: string;
let lastVisitor = 0;

async function signIn(password: string, address = email) {
    const response = await shop.ask('/store/shop/account/sign-in', {
        body: JSON.stringify({
            email: address,
            password,
            staySignedIn: true,
        }),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': `198.51.100.${lastVisitor}`,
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
    it('1.4 moves an old password at the first time', async () => {
        await accounts.addOldPassword(email, customerId);
        const first = await signIn(` ${OLD_PASSWORD} `, email.toUpperCase());
        expect(first).toMatchObject({
            answer: { newAccount: false },
            status: 200,
        });
        expect(SignedIn.parse(first.answer).keepUntil).not.toBeNull();
        expect(await accounts.providersOf(customerId)).toEqual([
            `emailpass:${email}`,
        ]);
        expect((await signIn(OLD_PASSWORD)).status).toBe(200);
        expect((await accounts.profileOf(customerId))?.confirmed_email).toBe(
            null,
        );
    });

    it('opens after a crash between saving and removing', async () => {
        await accounts.addOldPassword(email, customerId);
        await accounts.addPassword(email, customerId, OLD_PASSWORD);
        expect((await signIn(OLD_PASSWORD)).status).toBe(200);
    });

    it('opens after a crash before the new one had its account', async () => {
        await accounts.addOldPassword(email, customerId);
        await accounts.auth.register('emailpass', {
            body: { email, password: OLD_PASSWORD },
        });
        expect((await signIn(OLD_PASSWORD)).status).toBe(200);
        expect(await accounts.providersOf(customerId)).toEqual([
            `emailpass:${email}`,
        ]);
    });

    it('puts the old password back when a later step fails', async () => {
        await accounts.addOldPassword(email, customerId);
        const right = await findPassword(shop.scope, email, OLD_PASSWORD);
        if (!right) {
            throw new Error('The old password was not found.');
        }
        await expect(
            moveAndFail(shop.scope).run({
                input: { email, password: OLD_PASSWORD, right },
            }),
        ).rejects.toThrow('invented fault');
        expect(await accounts.providersOf(customerId)).toEqual([
            `old-password:${email}`,
        ]);
        expect((await signIn(OLD_PASSWORD)).status).toBe(200);
    });

    it('gives one answer for a wrong password and an unknown address', async () => {
        await accounts.addPassword(email, customerId, 'ander-woord');
        const wrong = await signIn(OLD_PASSWORD);
        expect(wrong).toEqual({
            answer: { code: 'sign_in_failed', values: {} },
            status: 401,
        });
        expect(await signIn(OLD_PASSWORD, newAddress())).toEqual(wrong);
    });

    it('refuses the right one after five wrong ones', async () => {
        await accounts.addPassword(email, customerId, OLD_PASSWORD);
        for (let wrong = 0; wrong < 5; wrong += 1) {
            expect((await signIn('ander-woord')).status).toBe(401);
        }
        expect(await signIn(OLD_PASSWORD)).toMatchObject({
            answer: {
                code: 'too_many_attempts',
                values: { limit: 'login_user' },
            },
            status: 429,
        });
    });

    it('does not count the right one', async () => {
        await accounts.addPassword(email, customerId, OLD_PASSWORD);
        for (let right = 0; right < 7; right += 1) {
            expect((await signIn(OLD_PASSWORD)).status).toBe(200);
        }
    });
});
