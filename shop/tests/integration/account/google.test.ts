import { randomUUID } from 'node:crypto';

import type { AuthIdentityDTO } from '@medusajs/framework/types';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import {
    connectGoogle,
    disconnectGoogle,
    signInWithGoogle,
} from '@minomarkt/medusa/src/workflows/account/google';
import { type StartedShop, startShop } from '../start.ts';
import {
    accountsOf,
    newAddress,
    OLD_PASSWORD,
    problemOf,
} from './accounts.ts';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;

async function answerOfGoogle(
    address = email,
    customerId?: string,
): Promise<AuthIdentityDTO> {
    const { id } = await accounts.addGoogle(
        address,
        randomUUID(),
        customerId,
    );
    return accounts.auth.retrieveAuthIdentity(id, {
        relations: ['provider_identities'],
    });
}

function signIn(identity: AuthIdentityDTO) {
    return signInWithGoogle(shop.scope, identity, randomUUID());
}

async function signInWith(password: string): Promise<number> {
    const { status } = await accounts.post('account/sign-in', {
        email,
        password,
        staySignedIn: false,
    });
    return status;
}

function known(id: string) {
    return accounts.auth.listAuthIdentities({ id: [id] });
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
});

afterAll(async () => {
    await shop?.stop();
});

beforeEach(() => {
    email = newAddress();
});

describe('signing in with Google', () => {
    it('makes an account with the name of Google', async () => {
        const identity = await answerOfGoogle(email.toUpperCase());
        expect((await signIn(identity)).newAccount).toBe(true);
        const [customer] = await accounts.accountsWith(email);
        expect(customer?.first_name).toBe('Noor');
        expect(
            (await accounts.profileOf(customer?.id ?? ''))?.confirmed_email,
        ).toBe(email);
    });

    it('1.6 goes by the number, also with another address at Google', async () => {
        const id = await accounts.makeAccount(email);
        const identity = await answerOfGoogle(newAddress(), id);
        expect((await signIn(identity)).newAccount).toBe(false);
        expect((await accounts.customers.retrieveCustomer(id)).email).toBe(
            email,
        );
        expect((await accounts.profileOf(id))?.confirmed_email).toBe(email);
    });

    it.each([
        [
            'made here',
            (id: string): Promise<void> =>
                accounts.addPassword(email, id, OLD_PASSWORD),
        ],
        [
            'of the old shop',
            (id: string): Promise<void> => accounts.addOldPassword(email, id),
        ],
    ])(
        'ends an unproven password %s when Google proves the address',
        async (_, addPassword) => {
            const id = await accounts.makeAccount(email, false);
            await addPassword(id);
            await accounts.addGoogle(newAddress(), randomUUID(), id);
            const identity = await answerOfGoogle(email, id);
            const earlier = await accounts.tokenOf(id);
            const { passwordCode, token } = await signIn(identity);
            const [provider] = identity.provider_identities ?? [];
            expect(await accounts.providersOf(id)).toEqual([
                `google:${provider?.entity_id}`,
            ]);
            expect((await accounts.profileOf(id))?.confirmed_email).toBe(
                email,
            );
            expect(await accounts.isSignedIn(token)).toBe(true);
            expect(await accounts.isSignedIn(earlier)).toBe(false);
            expect(await signInWith(OLD_PASSWORD)).toBe(401);
            const chosen = await accounts.post('account/password/set', {
                code: passwordCode,
                password: 'een nieuw woord',
            });
            expect(chosen.status).toBe(200);
            expect((await signIn(identity)).passwordCode).toBeNull();
            expect(await signInWith('een nieuw woord')).toBe(200);
        },
    );

    it('keeps the password of an address that was confirmed before', async () => {
        const id = await accounts.makeAccount(email);
        await accounts.addPassword(email, id, OLD_PASSWORD);
        const earlier = await accounts.tokenOf(id);
        const { passwordCode } = await signIn(await answerOfGoogle(email, id));
        expect(passwordCode).toBeNull();
        expect(await accounts.isSignedIn(earlier)).toBe(true);
        expect(await signInWith(OLD_PASSWORD)).toBe(200);
    });

    it('keeps the password when Google proves another address', async () => {
        const id = await accounts.makeAccount(email, false);
        await accounts.addPassword(email, id, OLD_PASSWORD);
        const identity = await answerOfGoogle(newAddress(), id);
        expect((await signIn(identity)).passwordCode).toBeNull();
        expect((await accounts.profileOf(id))?.confirmed_email).toBeNull();
        expect(await signInWith(OLD_PASSWORD)).toBe(200);
    });

    it('knows an account of the old shop by the number alone', async () => {
        const id = await accounts.makeAccount(email, false);
        const { id: identityId } = await accounts.auth.createAuthIdentities({
            app_metadata: { customer_id: id },
            provider_identities: [
                { entity_id: randomUUID(), provider: 'google' },
            ],
        });
        const identity = await accounts.auth.retrieveAuthIdentity(identityId, {
            relations: ['provider_identities'],
        });
        expect((await signIn(identity)).newAccount).toBe(false);
        expect((await accounts.profileOf(id))?.confirmed_email).toBeNull();
    });

    it('is refused without an address and without an account', async () => {
        const { id } = await accounts.auth.createAuthIdentities({
            provider_identities: [
                { entity_id: randomUUID(), provider: 'google' },
            ],
        });
        const identity = await accounts.auth.retrieveAuthIdentity(id, {
            relations: ['provider_identities'],
        });
        expect(await problemOf(signIn(identity))).toBe('google_unconfirmed');
    });

    it('1.7 connects by itself to a confirmed address', async () => {
        const id = await accounts.makeAccount(email);
        await signIn(await answerOfGoogle());
        expect(await accounts.providersOf(id)).toHaveLength(1);
    });

    it('1.8 leaves nothing behind for an address never confirmed', async () => {
        const id = await accounts.makeAccount(email, false);
        const identity = await answerOfGoogle();
        expect(await problemOf(signIn(identity))).toBe('address_in_use');
        expect(await accounts.providersOf(id)).toEqual([]);
        expect(await known(identity.id)).toEqual([]);
    });
});

describe('Google at an account', () => {
    it('is connected with any address, one at a time', async () => {
        const id = await accounts.makeAccount(email);
        await connectGoogle(shop.scope, await answerOfGoogle(), id);
        const second = await answerOfGoogle(newAddress());
        await connectGoogle(shop.scope, second, id);
        const [provider] = second.provider_identities ?? [];
        expect(await accounts.providersOf(id)).toEqual([
            `google:${provider?.entity_id}`,
        ]);
    });

    it('is refused when it belongs to somebody else', async () => {
        const id = await accounts.makeAccount(email);
        const otherId = await accounts.makeAccount(newAddress());
        const identity = await answerOfGoogle(newAddress(), otherId);
        expect(
            await problemOf(connectGoogle(shop.scope, identity, id)),
        ).toBe('google_in_use');
        expect(await accounts.providersOf(otherId)).toHaveLength(1);
    });

    it('goes away, also without a password', async () => {
        const id = await accounts.makeAccount(email);
        const identity = await answerOfGoogle(email, id);
        await disconnectGoogle(shop.scope, id);
        await disconnectGoogle(shop.scope, id);
        expect(await accounts.providersOf(id)).toEqual([]);
        expect(await known(identity.id)).toEqual([]);
    });
});
