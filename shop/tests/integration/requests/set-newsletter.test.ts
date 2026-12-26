import { Modules } from '@medusajs/framework/utils';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    readOutsideCopy,
    sendOutsideCopy,
} from '../../../apps/medusa/src/lib/outside-copy.ts';
import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptKeys } from '../../../apps/medusa/src/modules/system/settings/change.ts';
import brevo, {
    optOutSubject,
} from '../../../apps/medusa/src/outside-copies/brevo.ts';
import { confirmSignup } from '../../../apps/medusa/src/workflows/newsletter/confirm-signup.ts';
import { setNewsletter } from '../../../apps/medusa/src/workflows/newsletter/set-newsletter.ts';
import { type StartedShop, startShop } from '../start.ts';

const SECRET = 'invented-webhook-secret';

let shop: StartedShop;
let people: PeopleService;

async function addCustomer(
    email: string,
    values: { confirmed?: boolean; on?: boolean } = {},
): Promise<string> {
    const { id } = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email, first_name: 'Noor', has_account: true });
    await people.createCustomerProfiles({
        confirmed_email: values.confirmed ? email : null,
        customer_id: id,
        newsletter_consent: values.on ?? false,
        newsletter_consent_at: values.on ? new Date() : null,
    });
    return id;
}

async function set(customerId: string, on: boolean) {
    const { result } = await setNewsletter(shop.scope).run({
        input: { customerId, on },
    });
    return result;
}

async function profileOf(customerId: string) {
    const [profile] = await people.listCustomerProfiles({
        customer_id: customerId,
    });
    return profile;
}

function signupsOf(email: string) {
    return people.listNewsletterSignups({
        email_key: personKeys({ email }).emailKey ?? '',
    });
}

async function waitingOptOut(customerId: string, email: string) {
    const [signup] = await signupsOf(email);
    return readOutsideCopy(shop.scope, {
        service: OutsideCopyService.Brevo,
        subject: optOutSubject({ customerId, signupId: signup?.id ?? '' }),
    });
}

function acceptForm(email: string) {
    return people.createNewsletterSignups([
        {
            contact: email,
            email_key: personKeys({ email }).emailKey ?? '',
            request_id: `formreq_${email}`,
            state: SignupState.Accepted,
        },
    ]);
}

async function changeEmail(id: string, email: string): Promise<void> {
    await shop.scope
        .resolve(Modules.CUSTOMER)
        .updateCustomers(id, { email });
}

function refusalsOf(email: string) {
    return people.listMessageRefusals({
        email_key: personKeys({ email }).emailKey ?? '',
    });
}

function tell(body: unknown, token = SECRET): Promise<Response> {
    return shop.ask(`/wp-json/mino/v1/newsletter/brevo?token=${token}`, {
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
    });
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve(PEOPLE_MODULE);
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => stored,
        encryptedKeys: encryptKeys({ webhookSecret: SECRET }),
        group: SettingGroup.Newsletter,
        person: null,
    });
});

afterAll(async () => {
    await shop?.stop();
});

describe('the switch in the account', () => {
    it('is on at once for a confirmed address', async () => {
        const id = await addCustomer('noor@example.test', { confirmed: true });
        expect(await set(id, true)).toBe('on');
        expect(await profileOf(id)).toMatchObject({
            newsletter_consent: true,
            newsletter_consent_at: expect.any(Date),
        });
    });

    it.each([
        ['sem@example.test', false],
        ['unsubscribed@example.test', true],
    ])('asks for a click for %s', async (email, confirmed) => {
        const id = await addCustomer(email, { confirmed });
        expect(await set(id, true)).toBe('invited');
        expect((await profileOf(id))?.newsletter_consent).toBe(false);
    });

    it('fails without a signup that goes on by itself', async () => {
        const id = await addCustomer('silent@example.test');
        expect(await set(id, true)).toBe('failed');
        const [signup] = await signupsOf('silent@example.test');
        expect(signup?.state).toBe(SignupState.Cancelled);
    });

    it('is off at once, also when Brevo is silent', async () => {
        const id = await addCustomer('silent+1@example.test', { on: true });
        expect(await set(id, false)).toBeNull();
        expect(await profileOf(id)).toMatchObject({
            newsletter_consent: false,
            newsletter_consent_at: null,
        });
        const row = await waitingOptOut(id, 'silent+1@example.test');
        expect(row).toMatchObject({ attempts: 1, sent_at: null });
        expect(row?.next_attempt_at).toBeInstanceOf(Date);
    });

    it('keeps the old address of a refused opt-out after a change', async () => {
        const old = 'silent+oud@example.test';
        const id = await addCustomer(old, { on: true });
        await set(id, false);
        await changeEmail(id, 'nieuw@example.test');
        await set(id, true);
        await set(id, false);
        const subject = optOutSubject({
            customerId: id,
            signupId: (await signupsOf(old))[0]?.id ?? '',
        });
        expect((await signupsOf(old))[0]?.contact).toBe(old);
        expect(
            await sendOutsideCopy(shop.scope, brevo, subject),
        ).toBe('waiting');
        await brevo.whenClosed?.(shop.scope, subject);
        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({ kind: 'opt_out_failed', subject: `customer:${id}` });
        expect(alerts).not.toEqual([]);
        expect((await signupsOf(old))[0]?.contact).toBeNull();
    });

    it('forgets the address when Brevo took the opt-out', async () => {
        const email = 'klaar@example.test';
        const id = await addCustomer(email, { on: true });
        await set(id, false);
        expect((await signupsOf(email))[0]?.contact).toBeNull();
        expect((await waitingOptOut(id, email))?.sent_at).toBeInstanceOf(Date);
    });

    it('leaves an old address alone that somebody signed up again', async () => {
        const old = 'silent+opnieuw@example.test';
        const id = await addCustomer(old, { on: true });
        await set(id, false);
        await changeEmail(id, 'verhuisd@example.test');
        const [waiting] = await signupsOf(old);
        await people.createNewsletterSignups({
            contact: old,
            email_key: waiting?.email_key ?? '',
            request_id: 'formreq_invented',
            state: SignupState.Accepted,
        });
        const subject = optOutSubject({
            customerId: id,
            signupId: waiting?.id ?? '',
        });
        expect(
            await sendOutsideCopy(shop.scope, brevo, subject),
        ).toBe('done');
    });

    it('ends a signup of a form that was accepted before', async () => {
        const email = 'eerder@example.test';
        const id = await addCustomer(email, { on: true });
        const [accepted] = await acceptForm(email);
        const { code } = await people.makeLink({
            kind: LinkKind.Newsletter,
            subject: accepted?.id ?? null,
            target: null,
        });
        await set(id, false);
        const { result } = await confirmSignup(shop.scope).run({
            input: { code },
        });
        expect(result.state).toBe(SignupState.Cancelled);
        expect((await profileOf(id))?.newsletter_consent).toBe(false);
    });

    it('leaves an address alone that is on again', async () => {
        const email = 'silent+terug@example.test';
        const id = await addCustomer(email, { on: true });
        await set(id, false);
        const [profile] = await people.listCustomerProfiles({
            customer_id: id,
        });
        await people.updateCustomerProfiles({
            id: profile?.id ?? '',
            newsletter_consent: true,
        });
        const subject = optOutSubject({
            customerId: id,
            signupId: (await signupsOf(email))[0]?.id ?? '',
        });
        expect(
            await sendOutsideCopy(shop.scope, brevo, subject),
        ).toBe('done');
    });

    it('ends an open invitation when it goes off', async () => {
        const id = await addCustomer('open@example.test');
        await set(id, true);
        await set(id, false);
        const [signup] = await signupsOf('open@example.test');
        expect(signup?.state).toBe(SignupState.Cancelled);
    });
});

describe('a message of Brevo', () => {
    it('switches the account off, once', async () => {
        const email = 'weg@example.test';
        const id = await addCustomer(email, { on: true });
        await acceptForm(email);
        const event = { email: 'Weg@Example.test', event: 'unsubscribe' };
        expect((await tell(event)).status).toBe(200);
        expect((await tell([event, event])).status).toBe(200);
        expect((await profileOf(id))?.newsletter_consent).toBe(false);
        expect(await refusalsOf(email)).toHaveLength(1);
        expect((await signupsOf(email))[0]?.state).toBe(
            SignupState.Cancelled,
        );
    });

    it('is refused with a wrong secret', async () => {
        const email = 'blijft@example.test';
        const id = await addCustomer(email, { on: true });
        const event = { email, event: 'unsubscribe' };
        expect((await tell(event, 'wrong')).status).toBe(401);
        expect((await profileOf(id))?.newsletter_consent).toBe(true);
    });

    it('changes nothing for other events and unknown addresses', async () => {
        const email = 'onbekend@example.test';
        const events = [
            { email, event: 'unsubscribe' },
            { email: 'noor@example.test', event: 'opened' },
            'nothing',
        ];
        expect((await tell(events)).status).toBe(200);
        expect(await refusalsOf(email)).toEqual([]);
    });

    it('reads 500 events at most', async () => {
        const email = 'laatste@example.test';
        const id = await addCustomer(email, { on: true });
        const other = { email: 'x@example.test', event: 'opened' };
        const events = [
            ...Array.from({ length: 500 }, () => other),
            { email, event: 'unsubscribe' },
        ];
        expect((await tell(events)).status).toBe(200);
        expect((await profileOf(id))?.newsletter_consent).toBe(true);
    });
});
