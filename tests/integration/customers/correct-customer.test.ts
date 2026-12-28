import { Modules } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import {
    readAddresses,
    savedStateOfAddress,
} from '@minomarkt/medusa/src/workflows/customers/correct-address';
import {
    type Correction,
    CorrectionWork,
} from '@minomarkt/medusa/src/workflows/customers/correction-input';
import { readPerson } from '@minomarkt/medusa/src/workflows/customers/read/person';
import { startCorrecting } from '@minomarkt/medusa/src/workflows/customers/start-correcting';
import { addBlock } from '@minomarkt/medusa/src/workflows/messages/blocked-addresses';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { BlockReason, Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { accountsOf, newAddress } from '../account/accounts.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf, questionOf } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const PASSWORD = 'verzonnen-woord';

const ADDRESS = {
    address_1: 'Voorbeeldstraat',
    address_2: '12',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: '',
    first_name: '',
    is_default_shipping: false,
    last_name: '',
    phone: '',
    postal_code: '1234AB',
};

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let owner: StaffPerson;
let colleague: StaffPerson;
let email: string;
let customerId: string;

function act(person = owner) {
    return { channel: Channel.Dashboard, person };
}

function ask(correction: Correction, id = customerId, person = owner) {
    return startCorrecting(shop.scope, act(person), id, correction);
}

async function correct(
    correction: Correction,
    id = customerId,
    person = owner,
) {
    const { code } = await questionOf(ask(correction, id, person));
    return startCorrecting(shop.scope, act(person), id, {
        confirmation: code,
    });
}

async function signIn(address: string) {
    const { status } = await accounts.post('account/sign-in', {
        email: address,
        password: PASSWORD,
        staySignedIn: false,
    });
    return status;
}

async function defaults() {
    const addresses = await accounts.customers.listCustomerAddresses({
        customer_id: customerId,
        is_default_shipping: true,
    });
    return addresses.map(({ address_name: name }) => name);
}

async function addressId(name: string): Promise<string> {
    const [address] = await accounts.customers.listCustomerAddresses({
        address_name: name,
        customer_id: customerId,
    });
    return address?.id ?? '';
}

async function seenDetails() {
    const { contact } = await readPerson(shop.scope, customerId);
    const { firstName, lastName, phone } = contact;
    return { firstName, lastName, phone };
}

async function seenOf(id: string): Promise<string> {
    const addresses = await readAddresses(shop.scope, customerId);
    const address = addresses.find((one) => one.id === id);
    return address === undefined ? 'unknown' : savedStateOfAddress(address);
}

async function save(
    name: string,
    isDefault = false,
    id: string | null = null,
    person = owner,
) {
    return correct(
        {
            address: {
                ...ADDRESS,
                address_name: name,
                is_default_shipping: isDefault,
            },
            addressId: id,
            seen: id === null ? null : await seenOf(id),
            work: CorrectionWork.Address,
        },
        customerId,
        person,
    );
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
    owner = await makeStaff(shop.scope);
    colleague = await makeStaff(shop.scope);
});

afterAll(() => shop.stop());

beforeEach(async () => {
    email = newAddress();
    customerId = await accounts.makeAccount(email);
});

describe('correcting an account', () => {
    it('shows old and new, and writes one line without a value', async () => {
        const details = {
            firstName: 'Sem',
            lastName: 'Verzonnen',
            phone: '+31612345678',
            seen: await seenDetails(),
            work: CorrectionWork.Details,
        } as const;
        const { lines } = await questionOf(ask(details));
        expect(lines[0]).toBe('Voornaam: Noor wordt Sem.');
        await correct(details);
        const [customer] = await accounts.accountsWith(email);
        expect(customer).toMatchObject({
            first_name: 'Sem',
            phone: '+31612345678',
        });
        const logs = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({
                action: StaffAction.CustomerCorrect,
                result: ActionResult.Done,
                subject: customerId,
            });
        expect(logs.map((log) => log.details)).toEqual([
            { fields: ['firstName', 'lastName', 'phone'], work: 'details' },
        ]);
        expect((await problemOf(ask(details)))?.code).toBe(
            ProblemCode.AlreadyDone,
        );
    });

    it('refuses a name that was changed meanwhile', async () => {
        const seen = await seenDetails();
        const nameOf = (name: string) =>
            ({
                ...seen,
                firstName: name,
                seen,
                work: CorrectionWork.Details,
            }) as const;
        const { code } = await questionOf(ask(nameOf('Mijn')));
        await correct(nameOf('Ander'), customerId, colleague);
        const late = await problemOf(
            startCorrecting(shop.scope, act(), customerId, {
                confirmation: code,
            }),
        );
        expect(late?.code).toBe(ProblemCode.ChangedMeanwhile);
        expect((await problemOf(ask(nameOf('Mijn'))))?.code).toBe(
            ProblemCode.ChangedMeanwhile,
        );
        const [customer] = await accounts.accountsWith(email);
        expect(customer?.first_name).toBe('Ander');
    });

    it('scenario 13: moves the password to the new address', async () => {
        await accounts.addPassword(email, customerId, PASSWORD);
        const token = await accounts.tokenOf(customerId);
        const next = newAddress();
        await correct({ email: next, work: CorrectionWork.Email });
        expect(await signIn(email)).not.toBe(200);
        expect(await signIn(next)).toBe(200);
        expect(await accounts.isSignedIn(token)).toBe(false);
        expect((await accounts.profileOf(customerId))?.confirmed_email).toBe(
            null,
        );
        expect(await accounts.kindsAbout(customerId)).toContain(
            MessageKind.EmailChanged,
        );
    });

    it('asks a new address to confirm the newsletter', async () => {
        await accounts.people.changeProfile(customerId, {
            newsletter_consent: true,
            newsletter_consent_at: new Date(),
        });
        const next = newAddress();
        await correct({ email: next, work: CorrectionWork.Email });
        const signups = await accounts.people.listNewsletterSignups({
            email_key: personKeys({ email: next }).emailKey ?? '',
        });
        expect(signups.map(({ state }) => state)).toEqual(['confirming']);
        expect((await accounts.profileOf(customerId))?.newsletter_consent).toBe(
            false,
        );
    });

    it('refuses an address in use, also when it was free before', async () => {
        const next = newAddress();
        const correction = { email: next, work: CorrectionWork.Email } as const;
        const { code } = await questionOf(ask(correction));
        await accounts.makeAccount(next);
        const late = await problemOf(
            startCorrecting(shop.scope, act(), customerId, {
                confirmation: code,
            }),
        );
        expect(late?.code).toBe(ProblemCode.AddressInUse);
        expect((await problemOf(ask(correction)))?.code).toBe(
            ProblemCode.AddressInUse,
        );
    });

    it('names an address that changed after the question', async () => {
        const { code } = await questionOf(
            ask({ work: CorrectionWork.SignOut }),
        );
        await correct(
            { email: newAddress(), work: CorrectionWork.Email },
            customerId,
            colleague,
        );
        const late = await problemOf(
            startCorrecting(shop.scope, act(), customerId, {
                confirmation: code,
            }),
        );
        expect(late?.code).toBe(ProblemCode.ChangedMeanwhile);
    });

    it('makes an account for a guest, once', async () => {
        const address = newAddress();
        const guestId = await makeCustomer(shop.scope, {
            email: address,
            has_account: false,
        });
        await makeOrder(shop.scope, {
            email: address,
            placedAt: new Date('2027-01-08T12:00:00.000Z'),
        });
        await makeOrder(shop.scope, {
            email: address,
            firstName: 'Sem',
            language: Locale.Polish,
            placedAt: new Date('2027-01-09T12:00:00.000Z'),
        });
        const correction = { work: CorrectionWork.Account } as const;
        const made = await correct(correction, guestId);
        const [account] = await accounts.accountsWith(address);
        expect(account).toMatchObject({
            first_name: 'Sem',
            id: made.customerId,
        });
        expect(await accounts.kindsAbout(made.customerId)).toContain(
            MessageKind.AccountCreatedSetPassword,
        );
        const [profile] = await shop.scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: made.customerId });
        expect(profile?.language).toBe(Locale.Polish);
        expect((await problemOf(ask(correction, guestId)))?.code).toBe(
            ProblemCode.AddressInUse,
        );
    });

    it('promises no mail to an address that is blocked', async () => {
        await addBlock(shop.scope, {
            at: new Date(),
            email,
            reason: BlockReason.Complaint,
        });
        const link = await questionOf(
            ask({ work: CorrectionWork.PasswordLink }),
        );
        expect(link.lines.join(' ')).toContain('want dat adres is geblokkeerd');
        const change = await questionOf(
            ask({ email: newAddress(), work: CorrectionWork.Email }),
        );
        expect(change.lines.at(-1)).toContain(
            'Het oude adres krijgt geen mail.',
        );
    });

    it('refuses the sixth password link of a day', async () => {
        const correction = { work: CorrectionWork.PasswordLink } as const;
        for (let sent = 0; sent < 5; sent += 1) {
            await correct(correction);
        }
        expect((await problemOf(ask(correction)))?.code).toBe(
            ProblemCode.TooManyAttempts,
        );
    });

    it('signs out everywhere', async () => {
        const token = await accounts.tokenOf(customerId);
        await correct({ work: CorrectionWork.SignOut });
        expect(await accounts.isSignedIn(token)).toBe(false);
    });

    it('keeps a way to sign in when Google goes off', async () => {
        await accounts.addGoogle(email, crypto.randomUUID(), customerId);
        const alone = {
            withPasswordLink: false,
            work: CorrectionWork.Google,
        } as const;
        expect(await problemOf(ask(alone))).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'withPasswordLink' }] },
        });
        await correct({ ...alone, withPasswordLink: true });
        expect(await accounts.providersOf(customerId)).toEqual([]);
        expect(await accounts.kindsAbout(customerId)).toContain(
            MessageKind.PasswordReset,
        );
    });
});

describe('a code', () => {
    it('counts only for the customer it was asked for', async () => {
        const token = await accounts.tokenOf(customerId);
        const { code } = await questionOf(
            ask({ work: CorrectionWork.SignOut }),
        );
        const otherId = await accounts.makeAccount(newAddress());
        const problem = await problemOf(
            startCorrecting(shop.scope, act(), otherId, {
                confirmation: code,
            }),
        );
        expect(problem?.code).toBe(ProblemCode.NotFound);
        expect(await accounts.isSignedIn(token)).toBe(true);
    });
});

describe('the address book', () => {
    it('has one default, until that one is removed', async () => {
        await save('Thuis');
        expect(await defaults()).toEqual(['Thuis']);
        await save('Werk', true);
        expect(await defaults()).toEqual(['Werk']);
        await save('Werk', false, await addressId('Werk'));
        expect(await defaults()).toEqual(['Werk']);
        const workId = await addressId('Werk');
        await correct({
            addressId: workId,
            seen: await seenOf(workId),
            work: CorrectionWork.RemoveAddress,
        });
        expect(await defaults()).toEqual([]);
    });

    it('scenario 16: leaves the address of a placed order alone', async () => {
        const orderId = await makeOrder(shop.scope, { customerId, email });
        await save('Thuis');
        const id = await addressId('Thuis');
        await save('Nieuw huis', true, id);
        const order = await shop.scope
            .resolve(Modules.ORDER)
            .retrieveOrder(orderId, { relations: ['shipping_address'] });
        expect(order.shipping_address?.last_name).toBe('Verzonnen');
        expect(order.shipping_address?.id).not.toBe(id);
    });

    it('refuses an address that was changed meanwhile', async () => {
        await save('Thuis');
        const id = await addressId('Thuis');
        const stale = {
            address: { ...ADDRESS, city: 'Mijn stad' },
            addressId: id,
            seen: await seenOf(id),
            work: CorrectionWork.Address,
        } as const;
        const { code } = await questionOf(ask(stale));
        await save('Van de ander', true, id, colleague);
        const problems = [
            await problemOf(
                startCorrecting(shop.scope, act(), customerId, {
                    confirmation: code,
                }),
            ),
            await problemOf(ask(stale)),
            await problemOf(
                ask({
                    addressId: id,
                    seen: stale.seen,
                    work: CorrectionWork.RemoveAddress,
                }),
            ),
        ];
        expect(problems.map((problem) => problem?.code)).toEqual([
            ProblemCode.ChangedMeanwhile,
            ProblemCode.ChangedMeanwhile,
            ProblemCode.ChangedMeanwhile,
        ]);
        expect(await addressId('Van de ander')).toBe(id);
    });

    it('refuses the address of somebody else', async () => {
        await save('Thuis');
        const id = await addressId('Thuis');
        customerId = await accounts.makeAccount(newAddress());
        const problem = await problemOf(
            ask({
                addressId: id,
                seen: 'unknown',
                work: CorrectionWork.RemoveAddress,
            }),
        );
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });
});
