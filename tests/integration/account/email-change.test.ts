import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { openContent } from '@minomarkt/medusa/src/workflows/messages/saved-content';
import {
    EmailChanged,
    EmailUndone,
    LinkView,
} from '@minomarkt/shared/shapes/sign-in';
import { Locale } from '@minomarkt/shared/values/locale';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress, PASSWORD } from './accounts.ts';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let oldEmail: string;
let newEmail: string;
let customerId: string;

async function makeCode(
    kind: typeof LinkKind.EmailChange | typeof LinkKind.EmailUndo,
    target: string,
) {
    const { code } = await accounts.people.makeLink({
        kind,
        subject: customerId,
        target,
    });
    return code;
}

async function ask(currentPassword: string | null, email = newEmail) {
    return accounts.post(
        'account/email',
        { currentPassword, email },
        await accounts.tokenOf(customerId),
    );
}

async function confirm(code: string, signedInId = customerId) {
    return accounts.post(
        'account/email/confirm',
        { code },
        await accounts.tokenOf(signedInId),
        Locale.Persian,
    );
}

function undo(code: string) {
    return accounts.post(
        'account/email/undo',
        { code },
        undefined,
        Locale.Turkish,
    );
}

function signIn(email: string, password = PASSWORD) {
    return accounts.post('account/sign-in', {
        email,
        password,
        staySignedIn: false,
    });
}

async function addressOfAccount() {
    return (await accounts.customers.retrieveCustomer(customerId)).email;
}

async function switchNewsletterOn() {
    await accounts.people.changeProfile(customerId, {
        newsletter_consent: true,
        newsletter_consent_at: new Date(),
    });
}

function signupsOf(email: string) {
    return accounts.people.listNewsletterSignups({
        email_key: personKeys({ email }).emailKey ?? '',
    });
}

function openLinks(kind: LinkKind) {
    return accounts.people.listOneTimeLinks({
        kind,
        subject: customerId,
        used_at: null,
    });
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    oldEmail = newAddress();
    newEmail = newAddress();
    customerId = await accounts.makeAccount(oldEmail);
    await accounts.addPassword(oldEmail, customerId, PASSWORD);
});

describe('asking another address', () => {
    it('writes to both addresses and keeps the old one until then', async () => {
        expect(await ask(PASSWORD)).toEqual({
            answer: { received: true },
            status: 200,
        });
        expect(await accounts.kindsAbout(customerId)).toEqual([
            'email_change_confirm',
            'email_change_notice',
        ]);
        expect(await addressOfAccount()).toBe(oldEmail);
        const [undoLink] = await openLinks(LinkKind.EmailUndo);
        expect(undoLink?.target).toBe(oldEmail);
    });

    it.each([
        [null, 400, 'details_missing'],
        ['ander-woord', 401, 'wrong_password'],
    ])('needs the current password, not %j', async (typed, status, code) => {
        expect(await ask(typed)).toMatchObject({ answer: { code }, status });
        expect(await openLinks(LinkKind.EmailChange)).toEqual([]);
    });

    it('ends the link of an earlier request', async () => {
        await ask(PASSWORD);
        await ask(PASSWORD, newAddress());
        expect(await openLinks(LinkKind.EmailChange)).toHaveLength(1);
        expect(await openLinks(LinkKind.EmailUndo)).toHaveLength(2);
    });
});

describe('confirming another address', () => {
    it('moves account, password and refusals together', async () => {
        await accounts.people.createMessageRefusals({
            email_key: personKeys({ email: oldEmail }).emailKey ?? null,
            kind: 'review',
            time: new Date(),
        });
        const code = await makeCode(LinkKind.EmailChange, newEmail);
        expect(await confirm(code)).toEqual({
            answer: { passwordCode: null },
            status: 200,
        });
        expect(await addressOfAccount()).toBe(newEmail);
        expect((await accounts.profileOf(customerId))?.confirmed_email).toBe(
            newEmail,
        );
        expect((await signIn(newEmail)).status).toBe(200);
        expect((await signIn(oldEmail)).status).toBe(401);
        expect(
            await accounts.people.listMessageRefusals({
                email_key: personKeys({ email: newEmail }).emailKey ?? '',
            }),
        ).toHaveLength(1);
        expect(await confirm(code)).toMatchObject({
            answer: { code: 'link_used' },
        });
    });

    it('needs the browser of that same account, and says so before', async () => {
        const otherId = await accounts.makeAccount(newAddress());
        const code = await makeCode(LinkKind.EmailChange, newEmail);
        const refused = {
            answer: { code: 'not_allowed', values: {} },
            status: 403,
        };
        expect(await accounts.post('account/email/confirm', { code })).toEqual(
            refused,
        );
        expect(await confirm(code, otherId)).toEqual(refused);
        expect(await addressOfAccount()).toBe(oldEmail);

        const needsSignIn = async (token?: string) =>
            LinkView.parse(
                (await accounts.post('account/link/look', { code }, token))
                    .answer,
            ).needsSignIn;
        expect(await needsSignIn()).toBe(true);
        expect(await needsSignIn(await accounts.tokenOf(otherId))).toBe(true);
        expect(await needsSignIn(await accounts.tokenOf(customerId))).toBe(
            false,
        );
        expect((await confirm(code)).status).toBe(200);
    });

    it('ends every way of an account that was never confirmed', async () => {
        await accounts.people.changeProfile(customerId, {
            confirmed_email: null,
        });
        await accounts.addGoogle(newAddress(), crypto.randomUUID(), customerId);
        const earlier = await accounts.tokenOf(customerId);
        const { answer } = await confirm(
            await makeCode(LinkKind.EmailChange, newEmail),
        );
        const { passwordCode } = EmailChanged.parse(answer);
        expect(await accounts.providersOf(customerId)).toEqual([]);
        expect(await accounts.isSignedIn(earlier)).toBe(false);
        expect((await signIn(newEmail)).status).toBe(401);
        expect((await accounts.profileOf(customerId))?.confirmed_email).toBe(
            newEmail,
        );
        const chosen = await accounts.post('account/password/set', {
            code: passwordCode,
            password: 'een nieuw woord',
        });
        expect(chosen.status).toBe(200);
        expect((await signIn(newEmail, 'een nieuw woord')).status).toBe(200);
    });

    it('mails both addresses in the language of the page', async () => {
        await shop.ask('/store/shop/account/email', {
            body: JSON.stringify({
                currentPassword: PASSWORD,
                email: newEmail,
            }),
            headers: {
                authorization: `Bearer ${await accounts.tokenOf(customerId)}`,
                'content-type': 'application/json',
                'x-medusa-locale': Locale.Arabic,
                'x-visitor-ip': '203.0.113.251',
            },
            method: 'POST',
        });
        const mails = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({ receiver: [oldEmail, newEmail] });
        expect(
            mails.map(({ values }) => openContent(values ?? '').language),
        ).toEqual([Locale.Arabic, Locale.Arabic]);
    });

    it('changes nothing when the address has an account', async () => {
        await accounts.makeAccount(newEmail);
        const code = await makeCode(LinkKind.EmailChange, newEmail);
        expect(await confirm(code)).toMatchObject({
            answer: { code: 'address_in_use' },
        });
        expect(await addressOfAccount()).toBe(oldEmail);
        expect((await signIn(oldEmail)).status).toBe(200);
    });
});

describe('the newsletter of an account that changes its address', () => {
    it('leaves the old address and starts at the confirmed new one', async () => {
        await switchNewsletterOn();
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        expect(await signupsOf(oldEmail)).toEqual([
            expect.objectContaining({
                contact: null,
                state: SignupState.Cancelled,
            }),
        ]);
        expect(await signupsOf(newEmail)).toEqual([
            expect.objectContaining({ state: SignupState.Accepted }),
        ]);
        expect(await accounts.profileOf(customerId)).toMatchObject({
            newsletter_consent: true,
            newsletter_consent_at: expect.any(Date) as unknown,
        });
    });

    it('asks for a click where the address left the list before', async () => {
        newEmail = `unsubscribed+${crypto.randomUUID()}@example.test`;
        await switchNewsletterOn();
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        expect(await signupsOf(newEmail)).toEqual([
            expect.objectContaining({
                language: Locale.Persian,
                state: SignupState.Confirming,
            }),
        ]);
        expect((await accounts.profileOf(customerId))?.newsletter_consent).toBe(
            false,
        );
    });

    it('goes on later when Brevo is silent', async () => {
        newEmail = `silent+${crypto.randomUUID()}@example.test`;
        await switchNewsletterOn();
        const code = await makeCode(LinkKind.EmailChange, newEmail);
        expect((await confirm(code)).status).toBe(200);
        expect(await signupsOf(newEmail)).toEqual([
            expect.objectContaining({
                next_attempt_at: expect.any(Date) as unknown,
                state: SignupState.Pending,
            }),
        ]);
    });

    it('tells Brevo nothing when it is off', async () => {
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        expect(await signupsOf(oldEmail)).toEqual([]);
        expect(await signupsOf(newEmail)).toEqual([]);
    });

    it('comes back with the old address', async () => {
        await switchNewsletterOn();
        const undoCode = await makeCode(LinkKind.EmailUndo, oldEmail);
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        await undo(undoCode);
        expect(await signupsOf(newEmail)).toEqual([
            expect.objectContaining({
                contact: null,
                state: SignupState.Cancelled,
            }),
        ]);
        expect(await signupsOf(oldEmail)).toEqual([
            expect.objectContaining({ state: SignupState.Accepted }),
        ]);
    });
});

describe('"this was not me"', () => {
    it('puts the old address back and shuts every other way', async () => {
        const undoCode = await makeCode(LinkKind.EmailUndo, oldEmail);
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        await accounts.addGoogle(newEmail, crypto.randomUUID(), customerId);
        const token = await accounts.tokenOf(customerId);
        const { answer } = await undo(undoCode);
        expect(
            await accounts.mailLanguages(customerId, 'email_changed'),
        ).toEqual([Locale.Turkish]);
        const { passwordCode, result } = EmailUndone.parse(answer);
        expect(result).toBe('put_back');
        expect(await addressOfAccount()).toBe(oldEmail);
        expect(await accounts.isSignedIn(token)).toBe(false);
        expect(await accounts.providersOf(customerId)).toEqual([]);
        expect((await signIn(newEmail)).status).toBe(401);
        expect((await signIn(oldEmail)).status).toBe(401);
        const chosen = await accounts.post('account/password/set', {
            code: passwordCode,
            password: 'een nieuw woord',
        });
        expect(chosen.status).toBe(200);
        expect((await signIn(oldEmail, 'een nieuw woord')).status).toBe(200);
    });

    it('ends a link for own data that was asked in between', async () => {
        const undoCode = await makeCode(LinkKind.EmailUndo, oldEmail);
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        const request = await accounts.people.createPrivacyRequests({
            contact: newEmail,
            email_key: personKeys({ email: newEmail }).emailKey ?? null,
            kind: 'erase',
        });
        const { code } = await accounts.people.makeLink({
            kind: LinkKind.Privacy,
            subject: request.id,
            target: newEmail,
        });
        await undo(undoCode);
        expect(await accounts.post('privacy/confirm', { code })).toMatchObject({
            answer: { code: 'link_used' },
        });
    });

    it('cancels a change that was not confirmed yet', async () => {
        const undoCode = await makeCode(LinkKind.EmailUndo, oldEmail);
        const code = await makeCode(LinkKind.EmailChange, newEmail);
        const { answer } = await undo(undoCode);
        const { passwordCode, result } = EmailUndone.parse(answer);
        expect(result).toBe('cancelled');
        expect(passwordCode).not.toBeNull();
        expect(await confirm(code)).toMatchObject({
            answer: { code: 'link_used' },
        });
        expect(await addressOfAccount()).toBe(oldEmail);
    });

    it('3.5 asks staff when the old address has another account', async () => {
        const undoCode = await makeCode(LinkKind.EmailUndo, oldEmail);
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        await accounts.makeAccount(oldEmail);
        const token = await accounts.tokenOf(customerId);
        expect((await undo(undoCode)).answer).toEqual({
            passwordCode: null,
            result: 'by_hand',
        });
        expect(await addressOfAccount()).toBe(newEmail);
        expect(await accounts.isSignedIn(token)).toBe(false);
        expect(await accounts.kindsAbout(customerId)).toContain(
            'email_by_hand',
        );
    });
});

describe('an address that staff use too', () => {
    it('stays the sign-in address of the staff member', async () => {
        const [identity] = await accounts.auth.listAuthIdentities({
            app_metadata: { customer_id: customerId },
        });
        const id = identity?.id ?? '';
        await accounts.auth.updateAuthIdentities({
            app_metadata: { user_id: 'user_invented' },
            id,
        });
        await confirm(await makeCode(LinkKind.EmailChange, newEmail));
        expect(await addressOfAccount()).toBe(newEmail);
        expect(await accounts.providersOf(customerId)).toEqual([]);
        const [own] = await accounts.auth.listProviderIdentities({
            auth_identity_id: id,
        });
        expect(own?.entity_id).toBe(oldEmail);
    });
});
