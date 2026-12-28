import {
    countAttempt,
    isReached,
} from '@minomarkt/medusa/src/api/limits/count';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import {
    askSignInLink,
    writeTarget,
} from '@minomarkt/medusa/src/workflows/account/ask-sign-in-link';
import { SIGN_IN_LINK_PROVIDER } from '@minomarkt/medusa/src/workflows/account/move-identities';
import { openContent } from '@minomarkt/medusa/src/workflows/messages/saved-content';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { MAIL_MONTHS, MailMonth } from '@minomarkt/shared/mail-month';
import { SignedInByLink } from '@minomarkt/shared/shapes/sign-in';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { AccountPlace, LinkKind } from '@minomarkt/shared/values/people';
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

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let email: string;
let visitor: string;
let lastVisitor = 0;

function post(path: string, body: object): Promise<Response> {
    return shop.ask(`/store/shop/account/${path}`, {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            'x-visitor-ip': visitor,
        },
        method: 'POST',
    });
}

function ask(address = email) {
    return post('link', { email: address, returnTo: AccountPlace.Checkout });
}

async function makeCode(
    kind: 'claim_orders' | 'sign_in',
    customerId: string | null,
) {
    const { code } = await accounts.people.makeLink({
        kind,
        subject: customerId,
        target:
            kind === LinkKind.SignIn
                ? writeTarget({ email, returnTo: AccountPlace.Checkout })
                : email,
    });
    return code;
}

async function signInWith(password: string): Promise<number> {
    const { status } = await post('sign-in', {
        email,
        password,
        staySignedIn: false,
    });
    return status;
}

async function mailsTo(address: string) {
    const messages = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ receiver: address });
    return messages.map(({ kind }) => kind);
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
    lastVisitor += 1;
    visitor = `192.0.2.${lastVisitor}`;
});

describe('asking a sign-in link', () => {
    it('answers the same for a known and an unknown address', async () => {
        const known = newAddress();
        await accounts.makeAccount(known);
        const answers = await Promise.all(
            [known, email].map(async (address) => {
                const response = await ask(address);
                const answer: unknown = await response.json();
                return [response.status, answer];
            }),
        );
        expect(answers[0]).toEqual([200, { received: true }]);
        expect(answers[1]).toEqual(answers[0]);
        await vi.waitFor(async () => {
            expect(await mailsTo(known)).toEqual(['sign_in_link']);
            expect(await mailsTo(email)).toEqual(['sign_in_link_new']);
        });
    });

    it('knows an address in capitals and with spaces', async () => {
        await accounts.makeAccount(email);
        await askSignInLink(shop.scope, {
            email: ` ${email.toUpperCase()} `,
            language: Locale.Turkish,
            returnTo: AccountPlace.Dashboard,
            visitor,
        });
        expect(await mailsTo(email)).toEqual(['sign_in_link']);
    });

    it.each([
        ['ar', 'ar'],
        ['xx', 'nl'],
        [undefined, 'nl'],
    ])('writes in the language of the page: %s', async (asked, language) => {
        await shop.ask('/store/shop/account/link', {
            body: JSON.stringify({ email, returnTo: AccountPlace.Checkout }),
            headers: {
                'content-type': 'application/json',
                'x-visitor-ip': visitor,
                ...(asked !== undefined && { 'x-medusa-locale': asked }),
            },
            method: 'POST',
        });
        const mail = await vi.waitFor(async () => {
            const [found] = await shop.scope
                .resolve<SystemService>(SYSTEM_MODULE)
                .listMessages({ receiver: email });
            expect(found).toBeDefined();
            return found;
        });
        expect(openContent(mail?.values ?? '').language).toBe(language);
    });

    it('stops after five for one address', async () => {
        for (let asked = 0; asked < 5; asked += 1) {
            expect((await ask()).status).toBe(200);
        }
        const refused = await ask();
        expect(refused.status).toBe(429);
        expect(await refused.json()).toMatchObject({
            code: 'too_many_attempts',
            values: { limit: 'magic_link_email' },
        });
    });

    it('mails one visitor only so many new addresses in a day', async () => {
        const { number } = LIMITS[LimitName.NewAddressMailIp];
        const askNew = (address: string) =>
            askSignInLink(shop.scope, {
                email: address,
                language: Locale.Dutch,
                returnTo: AccountPlace.Dashboard,
                visitor,
            });
        for (let asked = 0; asked < number; asked += 1) {
            await askNew(newAddress());
        }
        await askNew(email);
        expect(await mailsTo(email)).toEqual([]);
        await accounts.makeAccount(email);
        await askNew(email);
        expect(await mailsTo(email)).toEqual(['sign_in_link']);
    });

    it('refuses a place to return to that is not on the list', async () => {
        const response = await post('link', {
            email,
            returnTo: 'https://evil.example.test',
        });
        expect(response.status).toBe(400);
    });
});

describe('the link', () => {
    it('signs in once, and is not used by looking', async () => {
        const id = await accounts.makeAccount(email, false);
        const code = await makeCode(LinkKind.SignIn, id);
        for (let look = 0; look < 2; look += 1) {
            const view = await post('link/look', { code });
            expect(await view.json()).toEqual({
                email,
                kind: 'sign_in',
                needsSignIn: false,
                newAccount: false,
                privacyKind: null,
            });
        }
        const used = await post('link/use', { code });
        expect(await used.json()).toMatchObject({
            keepUntil: null,
            newAccount: false,
            returnTo: 'checkout',
        });
        expect((await accounts.profileOf(id))?.confirmed_email).toBe(email);
        const again = await post('link/use', { code });
        expect(await again.json()).toMatchObject({ code: 'link_used' });
    });

    it('removes a password that was made before the address was proven', async () => {
        const id = await accounts.makeAccount(email, false);
        await accounts.addPassword(email, id, PASSWORD);
        const earlier = await accounts.tokenOf(id);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        const { passwordCode, token } = SignedInByLink.parse(await used.json());
        expect(await accounts.isSignedIn(token)).toBe(true);
        expect(await accounts.isSignedIn(earlier)).toBe(false);
        expect(await signInWith(PASSWORD)).toBe(401);
        const chosen = await post('password/set', {
            code: passwordCode,
            password: 'een nieuw woord',
        });
        expect(chosen.status).toBe(200);
        expect(await signInWith('een nieuw woord')).toBe(200);

        const next = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        expect(await next.json()).toMatchObject({ passwordCode: null });
        expect(await signInWith('een nieuw woord')).toBe(200);
    });

    it('keeps it once the address was confirmed', async () => {
        const id = await accounts.makeAccount(email);
        await accounts.addPassword(email, id, PASSWORD);
        const earlier = await accounts.tokenOf(id);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        expect(await used.json()).toMatchObject({ passwordCode: null });
        expect(await accounts.isSignedIn(earlier)).toBe(true);
        expect(await signInWith(PASSWORD)).toBe(200);
    });

    it('asks nothing of a customer without a password', async () => {
        const id = await accounts.makeAccount(email, false);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        expect(await used.json()).toMatchObject({ passwordCode: null });
    });

    it('removes it too when the link was for earlier orders', async () => {
        const id = await accounts.makeAccount(email, false);
        await accounts.addPassword(email, id, PASSWORD);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.ClaimOrders, id),
        });
        const { addedOrders, passwordCode } = SignedInByLink.parse(
            await used.json(),
        );
        expect(addedOrders).toBe(0);
        expect(passwordCode).not.toBeNull();
        expect(await signInWith(PASSWORD)).toBe(401);
    });

    it('removes a Google account that was connected before', async () => {
        const id = await accounts.makeAccount(email, false);
        await accounts.addGoogle(newAddress(), crypto.randomUUID(), id);
        const earlier = await accounts.tokenOf(id);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        const { passwordCode, token } = SignedInByLink.parse(await used.json());
        expect(passwordCode).toBeNull();
        expect(await accounts.isSignedIn(token)).toBe(true);
        expect(await accounts.isSignedIn(earlier)).toBe(false);
        expect(await accounts.providersOf(id)).toEqual([
            `${SIGN_IN_LINK_PROVIDER}:${email}`,
        ]);
    });

    it('removes password and Google of who never proved the address', async () => {
        const id = await accounts.makeAccount(email, false);
        await accounts.addPassword(email, id, PASSWORD);
        await accounts.addGoogle(newAddress(), crypto.randomUUID(), id, true);
        const earlier = await accounts.tokenOf(id);
        const used = await post('link/use', {
            code: await makeCode(LinkKind.SignIn, id),
        });
        const { passwordCode } = SignedInByLink.parse(await used.json());
        expect(passwordCode).not.toBeNull();
        expect(await accounts.isSignedIn(earlier)).toBe(false);
        expect(await signInWith(PASSWORD)).toBe(401);
        expect(await accounts.providersOf(id)).toEqual([
            `${SIGN_IN_LINK_PROVIDER}:${email}`,
        ]);
    });

    it('keeps a Google account that proved this address', async () => {
        const id = await accounts.makeAccount(email, false);
        const number = crypto.randomUUID();
        await accounts.addGoogle(email.toUpperCase(), number, id);
        const earlier = await accounts.tokenOf(id);
        await post('link/use', { code: await makeCode(LinkKind.SignIn, id) });
        expect(await accounts.providersOf(id)).toContain(`google:${number}`);
        expect(await accounts.isSignedIn(earlier)).toBe(true);
    });

    it('leaves Google alone once the address was confirmed', async () => {
        const id = await accounts.makeAccount(email);
        const number = crypto.randomUUID();
        await accounts.addGoogle(newAddress(), number, id);
        await post('link/use', { code: await makeCode(LinkKind.SignIn, id) });
        expect(await accounts.providersOf(id)).toContain(`google:${number}`);
    });

    it('makes the account of a new address after the press', async () => {
        const code = await makeCode(LinkKind.SignIn, null);
        const view = await post('link/look', { code });
        expect(await view.json()).toMatchObject({ newAccount: true });
        expect(await accounts.accountsWith(email)).toEqual([]);
        const used = await post('link/use', { code });
        expect(await used.json()).toMatchObject({ newAccount: true });
        const [customer] = await accounts.accountsWith(email);
        expect(await accounts.providersOf(customer?.id ?? '')).toEqual([
            `${SIGN_IN_LINK_PROVIDER}:${email}`,
        ]);
    });

    it('confirms the address before earlier orders are added', async () => {
        const id = await accounts.makeAccount(email, false);
        const code = await makeCode(LinkKind.ClaimOrders, id);
        const used = await post('link/use', { code });
        expect(await used.json()).toMatchObject({
            newAccount: false,
            returnTo: 'dashboard',
        });
        expect((await accounts.profileOf(id))?.confirmed_email).toBe(email);
    });

    it('confirms nothing when the address changed meanwhile', async () => {
        const id = await accounts.makeAccount(newAddress(), false);
        const code = await makeCode(LinkKind.ClaimOrders, id);
        const used = await post('link/use', { code });
        expect(await used.json()).toMatchObject({ code: 'link_unknown' });
        expect((await accounts.profileOf(id))?.confirmed_email).toBeNull();
    });

    it('of another part or without a row is unknown', async () => {
        const { code } = await accounts.people.makeLink({
            kind: LinkKind.StockAlert,
            subject: null,
            target: null,
        });
        for (const wrong of [code, crypto.randomUUID()]) {
            for (const path of ['link/look', 'link/use']) {
                const answer = await post(path, { code: wrong });
                expect(await answer.json()).toMatchObject({
                    code: 'link_unknown',
                });
            }
        }
    });
});

describe('the mails to strangers of one month', () => {
    it('stop by themselves, and customers still get theirs', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const sent = await system.createMessages(
            Array.from({ length: MAIL_MONTHS[MailMonth.Strangers] }, () => ({
                channel: MessageChannel.Email,
                due_at: new Date(),
                key: crypto.randomUUID(),
                kind: MessageKind.SignInLinkNew,
                service_number: 'invented',
                state: MessageState.Sent,
                subject: 'link:invented',
            })),
        );
        const known = newAddress();
        await accounts.makeAccount(known);
        for (const address of [email, known]) {
            await askSignInLink(shop.scope, {
                email: address,
                language: Locale.Dutch,
                returnTo: AccountPlace.Dashboard,
                visitor,
            });
        }
        expect(await mailsTo(email)).toEqual([]);
        expect(await mailsTo(known)).toEqual(['sign_in_link']);
        const alerts = await system.listMessages({
            kind: 'mail_limit_reached',
        });
        expect(
            alerts.filter(({ key }) => key.includes(MailMonth.Strangers)),
        ).toMatchObject([{ channel: 'dashboard' }]);
        await system.deleteMessages(sent.map(({ id }) => id));
    });
});

describe('the mails to new addresses of one day', () => {
    it('leave the room of customers alone', async () => {
        const total = LimitName.NewAddressMailTotal;
        while ((await isReached(total)).allowed) {
            await countAttempt(total);
        }
        const known = newAddress();
        await accounts.makeAccount(known);
        const answers = [await ask(known), await ask(email)];
        expect(answers.map(({ status }) => status)).toEqual([200, 200]);
        await vi.waitFor(async () => {
            expect(await mailsTo(known)).toEqual(['sign_in_link']);
        });
        expect(await mailsTo(email)).toEqual([]);
    });
});
