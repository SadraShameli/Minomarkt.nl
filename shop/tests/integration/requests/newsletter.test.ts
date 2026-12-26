import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LinkKind, RefusalKind } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { REQUESTS_MODULE } from '../../../apps/medusa/src/modules/requests/index.ts';
import type { RequestsService } from '../../../apps/medusa/src/modules/requests/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { sendWaitingSignups } from '../../../apps/medusa/src/jobs/newsletter-signups.ts';
import { confirmSignup } from '../../../apps/medusa/src/workflows/newsletter/confirm-signup.ts';
import { forgetContact } from '../../../apps/medusa/src/workflows/newsletter/forget-contact.ts';
import { startSignup } from '../../../apps/medusa/src/workflows/newsletter/signup.ts';
import {
    eraseRequestsOfPerson,
    findRequestsOfPerson,
} from '../../../apps/medusa/src/workflows/requests/person-requests.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let people: PeopleService;
let requests: RequestsService;

function keyOf(email: string): string {
    return personKeys({ email }).emailKey ?? '';
}

async function addRequest(
    email: string,
    changes: Record<string, unknown> = {},
): Promise<string> {
    const { id } = await requests.createFormRequests({
        answers: { email },
        box: RequestBox.Active,
        email,
        form: FormKind.Newsletter,
        last_touched_at: new Date(),
        ...changes,
    });
    return id;
}

async function signupOf(requestId: string) {
    const [signup] = await people.listNewsletterSignups({
        request_id: requestId,
    });
    return signup;
}

async function makeCode(requestId: string): Promise<string> {
    const { code } = await people.makeLink({
        kind: LinkKind.Newsletter,
        subject: (await signupOf(requestId))?.id ?? null,
        target: null,
    });
    return code;
}

async function confirm(code: string): Promise<SignupState> {
    const { result } = await confirmSignup(shop.scope).run({
        input: { code },
    });
    return result.state;
}

async function whileNewsletterIsOff(
    work: () => Promise<void>,
): Promise<void> {
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    const { id } = await system.createSettings({
        content: { enabled: false },
        group: SettingGroup.Newsletter,
    });
    forgetSettings(SettingGroup.Newsletter);
    try {
        await work();
    } finally {
        await system.deleteSettings(id);
        forgetSettings(SettingGroup.Newsletter);
    }
}

beforeAll(async () => {
    shop = await startShop();
    people = shop.scope.resolve(PEOPLE_MODULE);
    requests = shop.scope.resolve(REQUESTS_MODULE);
});

afterAll(async () => {
    await shop?.stop();
});

describe('the link in the mail', () => {
    it('switches the account on, forgets a refusal, and works twice', async () => {
        const email = 'gast@example.test';
        const customer = await shop.scope
            .resolve(Modules.CUSTOMER)
            .createCustomers({ email, has_account: true });
        await people.createMessageRefusals({
            email_key: keyOf(email),
            kind: RefusalKind.Newsletter,
            time: new Date(),
        });
        const id = await addRequest(email);
        expect(await startSignup(shop.scope, id)).toBe(SignupState.Confirming);
        const code = await makeCode(id);
        expect(await confirm(code)).toBe(SignupState.Accepted);
        expect(await confirm(code)).toBe(SignupState.Accepted);
        const [profile] = await people.listCustomerProfiles({
            customer_id: customer.id,
        });
        expect(profile?.newsletter_consent).toBe(true);
        expect(profile?.newsletter_consent_at).toBeInstanceOf(Date);
        expect(
            await people.listMessageRefusals({ email_key: keyOf(email) }),
        ).toEqual([]);
    });

    it('fails when it is unknown or its request left the inbox', async () => {
        const id = await addRequest('weg@example.test');
        await startSignup(shop.scope, id);
        const code = await makeCode(id);
        await requests.updateFormRequests({ box: RequestBox.Trash, id });
        expect(await confirm(code)).toBe(SignupState.Cancelled);
        const error: unknown = await confirm('unknown').catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.LinkUnknown);
    });

    it('waits when Brevo is silent', async () => {
        const id = await addRequest('silent@example.test');
        expect(await startSignup(shop.scope, id)).toBe(SignupState.Pending);
        expect(await confirm(await makeCode(id))).toBe(SignupState.Pending);
    });
});

describe('a confirmation while the newsletter is off', () => {
    it('waits, and counts when the newsletter is on again', async () => {
        const id = await addRequest('straks@example.test');
        await startSignup(shop.scope, id);
        const code = await makeCode(id);
        await whileNewsletterIsOff(async () => {
            expect(await confirm(code)).toBe(SignupState.Pending);
        });
        expect(await confirm(await makeCode(id))).toBe(SignupState.Accepted);
    });
});

describe('the job of waiting signups', () => {
    it('finds a request without a signup after 5 minutes', async () => {
        const id = await addRequest('later@example.test');
        await requests.createFormRequestEvents({
            action: 'received',
            request_id: id,
            time: new Date(Date.now() - 6 * 60_000),
        });
        await sendWaitingSignups(shop.scope);
        expect((await signupOf(id))?.state).toBe(SignupState.Confirming);
    });
});

describe('the data of a person', () => {
    it('finds a catering request by phone, and erases it', async () => {
        const id = await addRequest('', {
            answers: { name: 'Noor' },
            email: null,
            form: FormKind.Catering,
            phone: '+31612345678',
        });
        const person = { phone: '06 12 34 56 78' };
        const found = await findRequestsOfPerson(shop.scope, person);
        expect(found.map((request) => request.id)).toEqual([id]);
        expect(await eraseRequestsOfPerson(shop.scope, person)).toBe(1);
        expect(await findRequestsOfPerson(shop.scope, person)).toEqual([]);
    });

    it('finds nobody without an address or a number', async () => {
        expect(
            await findRequestsOfPerson(shop.scope, { email: '', phone: '' }),
        ).toEqual([]);
    });

    it('sends nothing more to an address that must be forgotten', async () => {
        const email = 'refused@example.test';
        const id = await addRequest(email);
        await startSignup(shop.scope, id);
        await requests.createFormRequestEvents({
            action: 'received',
            request_id: id,
            time: new Date(Date.now() - 6 * 60_000),
        });
        expect(await forgetContact(shop.scope, email)).toEqual({
            isForgotten: false,
            status: 400,
        });
        const forgotten = { contact: null, state: SignupState.Cancelled };
        expect(await signupOf(id)).toMatchObject(forgotten);
        await sendWaitingSignups(shop.scope);
        expect(await signupOf(id)).toMatchObject(forgotten);
        await eraseRequestsOfPerson(shop.scope, { email });
        expect(await signupOf(id)).toBeUndefined();
        expect(
            await forgetContact(shop.scope, 'gast@example.test'),
        ).toMatchObject({ isForgotten: true });
    });
});
