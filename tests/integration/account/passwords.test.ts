import {
    countAttempt,
    giveBackAttempt,
    isReached,
} from '@minomarkt/medusa/src/api/limits/count';
import { LimitName } from '@minomarkt/shared/limits';
import { Session } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind } from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress, PASSWORD } from './accounts.ts';

const NEW = 'een nieuw woord';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;
let customerId: string;

function signIn(password: string) {
    return accounts.post('account/sign-in', {
        email,
        password,
        staySignedIn: false,
    });
}

async function makeCode(target = email) {
    const { code } = await accounts.people.makeLink({
        kind: LinkKind.SetPassword,
        subject: customerId,
        target,
    });
    return code;
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    email = newAddress();
    customerId = await accounts.makeAccount(email, false);
});

describe('asking a link for a password', () => {
    it('answers the same for a known and an unknown address', async () => {
        const known = await accounts.post('account/password', { email });
        expect(known).toEqual({ answer: { received: true }, status: 200 });
        expect(
            await accounts.post('account/password', { email: newAddress() }),
        ).toEqual(known);
        await vi.waitFor(async () => {
            expect(await accounts.kindsAbout(customerId)).toEqual([
                'password_reset',
            ]);
        });
    });
});

describe('a password through a link', () => {
    it.each([
        [
            'a password',
            (): Promise<unknown> =>
                accounts.addPassword(email, customerId, PASSWORD),
        ],
        ['none', async (): Promise<unknown> => undefined],
    ])('works for who had %s', async (_, prepare) => {
        await prepare();
        const before = await accounts.tokenOf(customerId);
        const older = await makeCode();
        const code = await makeCode();
        const { answer, status } = await accounts.post(
            'account/password/set',
            { code, password: ` ${NEW} ` },
            undefined,
            'fa',
        );
        expect(status).toBe(200);
        expect(
            await accounts.mailLanguages(customerId, 'password_changed'),
        ).toEqual(['fa']);
        const session = Session.parse(answer);
        expect(session.keepUntil).toBeNull();
        expect(await accounts.isSignedIn(session.token)).toBe(true);
        expect(await accounts.isSignedIn(before)).toBe(false);
        expect(await accounts.providersOf(customerId)).toEqual([
            `emailpass:${email}`,
        ]);
        expect((await signIn(PASSWORD)).status).toBe(401);
        expect((await signIn(NEW)).status).toBe(200);
        expect((await accounts.profileOf(customerId))?.confirmed_email).toBe(
            email,
        );
        for (const dead of [code, older]) {
            expect(
                await accounts.post('account/password/set', {
                    code: dead,
                    password: NEW,
                }),
            ).toMatchObject({ answer: { code: 'link_used' } });
        }
    });

    it.each([
        ['removes', false],
        ['keeps', true],
    ])(
        '%s Google when the address was proven before: %s',
        async (_, isProven) => {
            const number = crypto.randomUUID();
            await accounts.people.changeProfile(customerId, {
                confirmed_email: isProven ? email : null,
            });
            await accounts.addPassword(email, customerId, PASSWORD);
            await accounts.addGoogle(newAddress(), number, customerId);
            const { status } = await accounts.post('account/password/set', {
                code: await makeCode(),
                password: NEW,
            });
            expect(status).toBe(200);
            expect(await accounts.providersOf(customerId)).toEqual([
                `emailpass:${email}`,
                ...(isProven ? [`google:${number}`] : []),
            ]);
            expect((await signIn(NEW)).status).toBe(200);
        },
    );

    it('is refused when too short, and the link still works', async () => {
        const code = await makeCode();
        expect(
            await accounts.post('account/password/set', {
                code,
                password: ' 1234567 ',
            }),
        ).toEqual({
            answer: { code: 'password_too_short', values: { minimum: 8 } },
            status: 400,
        });
        const set = { code, password: '12345678' };
        expect((await accounts.post('account/password/set', set)).status).toBe(
            200,
        );
    });

    it('is refused after the address changed', async () => {
        const code = await makeCode(newAddress());
        expect(
            await accounts.post('account/password/set', {
                code,
                password: NEW,
            }),
        ).toMatchObject({ answer: { code: 'link_unknown' } });
    });
});

describe('changing a password', () => {
    beforeEach(async () => {
        await accounts.addPassword(email, customerId, PASSWORD);
    });

    it('keeps this device signed in as long as before', async () => {
        const other = await accounts.tokenOf(customerId);
        const token = await accounts.tokenOf(customerId, true);
        const { answer, status } = await accounts.post(
            'account/password/change',
            { currentPassword: PASSWORD, password: NEW },
            token,
            'tr',
        );
        expect(
            await accounts.mailLanguages(customerId, 'password_changed'),
        ).toEqual(['tr']);
        expect(status).toBe(200);
        const session = Session.parse(answer);
        expect(session.keepUntil).not.toBeNull();
        expect(await accounts.isSignedIn(session.token)).toBe(true);
        expect(await accounts.isSignedIn(other)).toBe(false);
        expect(await accounts.isSignedIn(token)).toBe(false);
        expect((await signIn(NEW)).status).toBe(200);
    });

    it('changes nothing with a wrong current one', async () => {
        const token = await accounts.tokenOf(customerId);
        expect(
            await accounts.post(
                'account/password/change',
                { currentPassword: 'ander-woord', password: NEW },
                token,
            ),
        ).toMatchObject({ answer: { code: 'wrong_password' }, status: 401 });
        expect(await accounts.isSignedIn(token)).toBe(true);
        expect((await signIn(PASSWORD)).status).toBe(200);
    });
});

describe('the mails for accounts of one day', () => {
    it('are not used up by addresses without an account', async () => {
        const total = LimitName.AccountMailTotal;
        while ((await isReached(total)).allowed) {
            await countAttempt(total);
        }
        await giveBackAttempt(total, '');
        for (let asked = 0; asked < 3; asked += 1) {
            expect(
                await accounts.post('account/password', {
                    email: newAddress(),
                }),
            ).toMatchObject({ status: 200 });
        }
        expect((await isReached(total)).allowed).toBe(true);
        await accounts.post('account/password', { email });
        await vi.waitFor(async () => {
            expect(await accounts.kindsAbout(customerId)).toEqual([
                'password_reset',
            ]);
        });
    });
});
