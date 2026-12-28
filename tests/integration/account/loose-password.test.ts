import { Modules } from '@medusajs/framework/utils';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { writeTarget } from '@minomarkt/medusa/src/workflows/account/ask-sign-in-link';
import { inviteStaff } from '@minomarkt/medusa/src/workflows/staff/invite-staff';
import { inviteStaffAgain } from '@minomarkt/medusa/src/workflows/staff/invite-staff-again';
import {
    AccountPlace,
    Channel,
    LinkKind,
} from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { makeOwner } from '../catalogue/catalogue.ts';
import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress } from './accounts.ts';

const STRANGER = 'password-of-a-stranger';
const OWN = 'password-of-the-owner';
const Token = z.object({ token: z.string() });

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;

async function askStaff(path: string, body: object, token?: string) {
    const response = await fetch(`${shop.server.address}${path}`, {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            ...(token && { authorization: `Bearer ${token}` }),
        },
        method: 'POST',
    });
    const answer: unknown = await response.json();
    return {
        status: response.status,
        token: Token.safeParse(answer).data?.token,
    };
}

const register = (address: string, password: string) =>
    askStaff('/auth/user/emailpass/register', { email: address, password });

const leaveLoose = (address: string) =>
    accounts.auth.register('emailpass', {
        body: { email: address, password: STRANGER },
    });

async function signIn(address: string, password: string): Promise<number> {
    const { status } = await accounts.post('account/sign-in', {
        email: address,
        password,
        staySignedIn: false,
    });
    return status;
}

function tokenOf(address: string): string {
    return new URLSearchParams(address.split('?', 2).at(-1)).get('token') ?? '';
}

async function invite(address: string): Promise<string> {
    const person = await makeOwner(shop.scope);
    const { result } = await inviteStaff(shop.scope).run({
        input: {
            channel: Channel.Dashboard,
            key: crypto.randomUUID(),
            person,
            wanted: {
                email: address,
                name: 'Invented Person',
                role: 'staff',
                telegramNumbers: [],
            },
        },
    });
    return tokenOf(result.address);
}

async function accept(
    token: string,
    identity: string | undefined,
    address: string,
): Promise<number> {
    const { status } = await askStaff(
        `/admin/invites/accept?token=${token}`,
        { email: address, first_name: 'Bo', last_name: 'Verzonnen' },
        identity,
    );
    return status;
}

async function becomeStaff(address: string): Promise<void> {
    const token = await invite(address);
    const made = await register(address, OWN);
    expect(await accept(token, made.token, address)).toBe(200);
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
});

describe('registering at the staff address', () => {
    it('is refused for a customer and for an unknown address', async () => {
        await accounts.makeAccount(email);
        expect((await register(email, STRANGER)).status).toBe(401);
        expect((await register(newAddress(), STRANGER)).status).toBe(401);
        expect(await signIn(email, STRANGER)).toBe(401);
    });

    it('works for an invited address, also when a stranger was first', async () => {
        await leaveLoose(email);
        await becomeStaff(email);
        const signedIn = await askStaff('/auth/user/emailpass', {
            email,
            password: OWN,
        });
        expect(signedIn.status).toBe(200);
    });

    it('takes no invitation with the sign-in of another address', async () => {
        const other = newAddress();
        const [token] = [await invite(email), await invite(other)];
        const made = await register(other, OWN);
        expect(await accept(token, made.token, email)).toBe(401);
    });

    it('takes no invitation with what the database keeps of it', async () => {
        const token = await invite(email);
        const made = await register(email, OWN);
        const [kept] = await shop.scope
            .resolve(Modules.USER)
            .listInvites({ email });
        expect(kept?.token).not.toBe(token);
        expect(await accept(kept?.token ?? '', made.token, email)).toBe(401);
        expect(await accept(token, made.token, email)).toBe(200);
        expect(await accept(token, made.token, email)).toBe(401);
    });

    it('takes only the newest link of an invitation', async () => {
        const older = await invite(email);
        const [member] = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listStaffMembers({ email });
        const { result } = await inviteStaffAgain(shop.scope).run({
            input: {
                channel: Channel.Dashboard,
                key: crypto.randomUUID(),
                person: await makeOwner(shop.scope),
                staffId: member?.id ?? '',
            },
        });
        const made = await register(email, OWN);
        expect(await accept(older, made.token, email)).toBe(401);
        expect(await accept(tokenOf(result.address), made.token, email)).toBe(
            200,
        );
    });

    it('gives the invited address, whatever was sent with it', async () => {
        const victim = newAddress();
        await accounts.makeAccount(victim);
        const token = await invite(email);
        const made = await register(email, OWN);
        expect(await accept(token, made.token, victim)).toBe(200);
        const users = shop.scope.resolve(Modules.USER);
        expect(await users.listUsers({ email: victim })).toEqual([]);
        expect(await users.listUsers({ email })).toHaveLength(1);
    });
});

describe('a password that belongs to nobody', () => {
    it.each([
        ['made before the account', false],
        ['made after the account', true],
    ])('opens no account, %s', async (_name, isLater) => {
        if (!isLater) {
            await leaveLoose(email);
        }
        await accounts.makeAccount(email);
        if (isLater) {
            await leaveLoose(email);
        }
        expect(await signIn(email, STRANGER)).toBe(401);
    });

    it('is gone when the owner of the address uses a link', async () => {
        await leaveLoose(email);
        const { code } = await accounts.people.makeLink({
            kind: LinkKind.SignIn,
            subject: null,
            target: writeTarget({ email, returnTo: AccountPlace.Dashboard }),
        });
        expect((await accounts.post('account/link/use', { code })).status).toBe(
            200,
        );
        expect(
            await accounts.auth.listProviderIdentities({
                entity_id: email,
                provider: 'emailpass',
            }),
        ).toEqual([]);
    });
});

describe('staff who are customers too', () => {
    it('get in with their staff password', async () => {
        await becomeStaff(email);
        await accounts.makeAccount(email);
        expect(await signIn(email, OWN)).toBe(200);
    });

    it('do not get in with the staff password once they are off', async () => {
        await becomeStaff(email);
        await accounts.makeAccount(email);
        const staff = shop.scope.resolve<StaffService>(STAFF_MODULE);
        const [member] = await staff.listStaffMembers({ email });
        await staff.updateStaffMembers({ id: member?.id ?? '', on: false });
        expect(await signIn(email, OWN)).toBe(401);
    });
});
