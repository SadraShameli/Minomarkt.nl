import { Modules } from '@medusajs/framework/utils';
import { SignupState } from '@minomarkt/shared/values/requests';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readOutsideCopy } from '../../../apps/medusa/src/lib/outside-copy.ts';
import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptKeys } from '../../../apps/medusa/src/modules/system/settings/change.ts';
import { optOutSubject } from '../../../apps/medusa/src/outside-copies/brevo.ts';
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
        const row = await readOutsideCopy(shop.scope, {
            service: OutsideCopyService.Brevo,
            subject: optOutSubject(id),
        });
        expect(row).toMatchObject({ attempts: 1, sent_at: null });
        expect(row?.next_attempt_at).toBeInstanceOf(Date);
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
        const event = { email: 'Weg@Example.test', event: 'unsubscribe' };
        expect((await tell(event)).status).toBe(200);
        expect((await tell([event, event])).status).toBe(200);
        expect((await profileOf(id))?.newsletter_consent).toBe(false);
        expect(await refusalsOf(email)).toHaveLength(1);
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
