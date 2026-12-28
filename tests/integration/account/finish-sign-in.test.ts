import { getAuthContextFromJwtToken } from '@medusajs/framework/http';
import { requireCustomer } from '@minomarkt/medusa/src/modules/people/access/require-customer';
import { underAddressLocks } from '@minomarkt/medusa/src/workflows/account/email-address';
import { finishSignIn } from '@minomarkt/medusa/src/workflows/account/finish-sign-in';
import { SIGN_IN_LINK_PROVIDER } from '@minomarkt/medusa/src/workflows/account/move-identities';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { Locale } from '@minomarkt/shared/values/locale';
import { SignInWay } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress, problemOf } from './accounts.ts';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;
let visitor: string;

async function identityOfLink(): Promise<string> {
    const way = { entity_id: email, provider: SIGN_IN_LINK_PROVIDER };
    const [known] = await accounts.auth.listAuthIdentities({
        provider_identities: way,
    });
    const { id } =
        known ??
        (await accounts.auth.createAuthIdentities({
            provider_identities: [way],
        }));
    return id;
}

async function finish(authIdentityId: string, way: SignInWay = SignInWay.Link) {
    const { result } = await finishSignIn(shop.scope).run({
        input: {
            authIdentityId,
            email,
            firstName: 'Noor',
            language: Locale.Dutch,
            lastName: '',
            staySignedIn: false,
            visitor,
            way,
        },
    });
    return result;
}

function customerOf(token: string) {
    const auth = getAuthContextFromJwtToken(
        `Bearer ${token}`,
        shop.settings.JWT_SECRET ?? '',
        ['bearer'],
        ['customer'],
    );
    return requireCustomer(shop.scope, auth ?? undefined);
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(() => {
    email = newAddress();
    visitor = crypto.randomUUID();
});

describe('the end of every way to sign in', () => {
    it('makes an account, with a confirmed address and its messages', async () => {
        const { newAccount, token } = await finish(await identityOfLink());
        expect(newAccount).toBe(true);
        const [customer] = await accounts.accountsWith(email);
        const id = customer?.id ?? '';
        expect(await customerOf(token)).toEqual({
            customerId: id,
            email,
        });
        expect((await accounts.profileOf(id))?.confirmed_email).toBe(email);
        expect(await accounts.providersOf(id)).toEqual([
            `sign-in-link:${email}`,
        ]);
        expect(await accounts.kindsAbout(id)).toEqual(
            expect.arrayContaining(['account_created', 'account_new']),
        );
    });

    it('keeps the moment of the last sign-in', async () => {
        const before = new Date();
        const authIdentityId = await identityOfLink();
        await finish(authIdentityId);
        const [customer] = await accounts.accountsWith(email);
        const first = await accounts.profileOf(customer?.id ?? '');
        expect(first?.last_sign_in_at?.getTime()).toBeGreaterThanOrEqual(
            before.getTime(),
        );
        await finish(authIdentityId);
        const second = await accounts.profileOf(customer?.id ?? '');
        expect(second?.last_sign_in_at?.getTime()).toBeGreaterThan(
            first?.last_sign_in_at?.getTime() ?? 0,
        );
    });

    it('goes on with an identity that has its account', async () => {
        const authIdentityId = await identityOfLink();
        await finish(authIdentityId);
        expect((await finish(authIdentityId)).newAccount).toBe(false);
        expect(await accounts.accountsWith(email)).toHaveLength(1);
    });

    it('puts a confirmed account on Google', async () => {
        const id = await accounts.makeAccount(email);
        const google = await accounts.addGoogle(email, crypto.randomUUID());
        const { newAccount } = await finish(google.id, SignInWay.Google);
        expect(newAccount).toBe(false);
        expect(await accounts.providersOf(id)).toHaveLength(1);
    });

    it('keeps Google away from an address that was never confirmed', async () => {
        const id = await accounts.makeAccount(email, false);
        const google = await accounts.addGoogle(email, crypto.randomUUID());
        expect(await problemOf(finish(google.id, SignInWay.Google))).toBe(
            'address_in_use',
        );
        expect(await accounts.providersOf(id)).toEqual([]);
    });

    it('confirms such an address with a link', async () => {
        const id = await accounts.makeAccount(email, false);
        await finish(await identityOfLink());
        expect((await accounts.profileOf(id))?.confirmed_email).toBe(email);
    });

    it('makes no account with a password alone', async () => {
        const { authIdentity } = await accounts.auth.register('emailpass', {
            body: { email, password: 'geheim-woord' },
        });
        expect(
            await problemOf(finish(authIdentity?.id ?? '', SignInWay.Password)),
        ).toBe('sign_in_failed');
        expect(await accounts.accountsWith(email)).toEqual([]);
    });

    it('refuses an identity whose account is gone', async () => {
        const google = await accounts.addGoogle(
            email,
            crypto.randomUUID(),
            'cus_invented',
        );
        expect(await problemOf(finish(google.id, SignInWay.Google))).toBe(
            'sign_in_failed',
        );
    });

    it('makes one account for two first sign-ins at once', async () => {
        const answers = await Promise.all(
            [1, 2].map(() =>
                underAddressLocks(shop.scope, [email], async () =>
                    finish(await identityOfLink()),
                ),
            ),
        );
        expect(answers.filter(({ newAccount }) => newAccount)).toHaveLength(1);
        expect(await accounts.accountsWith(email)).toHaveLength(1);
    });

    it('makes no more accounts an hour for one visitor than allowed', async () => {
        const { number } = LIMITS[LimitName.RegisterIp];
        for (let made = 0; made < number; made += 1) {
            email = newAddress();
            await finish(await identityOfLink());
        }
        email = newAddress();
        expect(await problemOf(finish(await identityOfLink()))).toBe(
            'too_many_attempts',
        );
        expect(await accounts.accountsWith(email)).toEqual([]);
    });
});
