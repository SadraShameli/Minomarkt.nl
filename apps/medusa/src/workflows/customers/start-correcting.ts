import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, SignInWay } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { readSettings } from '~/modules/system/settings/read';
import { requireSameState, stateOf } from '~/workflows/catalogue/state-of';

import { type AccountContact, readContact } from '../account/contact.ts';
import { cleanAddress, underAddressLocks } from '../account/email-address.ts';
import { readLinkSubjects } from '../account/email-undo.ts';
import { findCustomerId } from '../account/finish-sign-in.ts';
import { GOOGLE_PROVIDER } from '../account/move-identities.ts';
import {
    isOfProvider,
    readIdentitiesOf,
} from '../account/password-identity.ts';
import { sendMovedNewsletter } from '../newsletter/move-newsletter.ts';
import {
    correctAddress,
    readAddresses,
    removeAddress,
    requireSeenAddress,
} from './correct-address.ts';
import {
    correctCustomer,
    correctEmail,
    disconnectGoogleByStaff,
    makeGuestAccount,
} from './correct-customer.ts';
import {
    Correction,
    CorrectionWork,
    type CustomerAddressInput,
} from './correction-input.ts';
import { type OpenedPerson, readPerson } from './read/person.ts';
import { requirePasswordMail, sendPasswordLink } from './send-password-link.ts';
import { signOutEverywhere } from './sign-out-everywhere.ts';
import { type Confirmed, isConfirmed } from './staff-act.ts';

const NOTHING = 'leeg';

const Prepared = z.object({
    correction: Correction,
    customerId: Id,
    seenEmail: z.string().nullable(),
});

type AddressLine = Partial<
    Readonly<
        Record<
            Exclude<keyof CustomerAddressInput, 'is_default_shipping'>,
            string | null
        >
    >
>;

type Work<Kind extends CorrectionWork> = Extract<Correction, { work: Kind }>;

export interface CorrectedCustomer {
    readonly customerId: string;
}

function refuseField(field: string): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: [{ fault: DetailFault.Invalid, field }],
    });
}

function refuseDone(): never {
    return throwProblem(ProblemCode.AlreadyDone, {
        at: null,
        person: null,
        state: null,
    });
}

function changedLine(label: string, old: string, next: string): string[] {
    return old === next
        ? []
        : [`${label}: ${old || NOTHING} wordt ${next || NOTHING}.`];
}

function addressLine(address: AddressLine): string {
    const parts = [
        address.address_name,
        [address.first_name, address.last_name].filter(Boolean).join(' '),
        address.company,
        [address.address_1, address.address_2].filter(Boolean).join(' '),
        [address.postal_code, address.city].filter(Boolean).join(' '),
        address.phone,
    ];
    return parts.filter(Boolean).join(', ');
}

async function requireFreeEmail(
    scope: MedusaContainer,
    email: string,
): Promise<void> {
    if ((await findCustomerId(scope, email)) !== null) {
        throwProblem(ProblemCode.AddressInUse, {});
    }
}

async function requireMailOn(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    if (!kinds[kind]) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
}

async function requirePasswordLink(customerId: string): Promise<void> {
    await requireMailOn(MessageKind.PasswordReset);
    await requirePasswordMail(customerId);
}

function requireAccount({ kind }: OpenedPerson): void {
    if (kind !== ActorKind.Customer) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

function requireSeenDetails(
    { contact }: OpenedPerson,
    { seen }: Work<typeof CorrectionWork.Details>,
): void {
    const { firstName, lastName, phone } = contact;
    requireSameState(
        [firstName, lastName, phone],
        stateOf([seen.firstName, seen.lastName, seen.phone]),
    );
}

async function describeDetails(
    person: OpenedPerson,
    correction: Work<typeof CorrectionWork.Details>,
): Promise<string[]> {
    const { contact } = person;
    const { firstName, lastName, phone } = correction;
    const lines = [
        ...changedLine('Voornaam', contact.firstName, firstName),
        ...changedLine('Achternaam', contact.lastName, lastName),
        ...changedLine('Telefoon', contact.phone, phone),
    ];
    if (lines.length === 0) {
        refuseDone();
    }
    requireSeenDetails(person, correction);
    return [...lines, 'Geplaatste bestellingen houden hun gegevens.'];
}

async function describeEmail(
    scope: MedusaContainer,
    { contact }: OpenedPerson,
    { email }: Work<typeof CorrectionWork.Email>,
): Promise<string[]> {
    if (cleanAddress(contact.email) === email) {
        refuseDone();
    }
    await requireFreeEmail(scope, email);
    return [
        ...changedLine('E-mailadres', contact.email ?? '', email),
        'De klant logt daarna in met het nieuwe adres en hetzelfde wachtwoord, en wordt overal uitgelogd.',
        'Het nieuwe adres telt als niet bevestigd. Het oude adres krijgt een mail.',
    ];
}

async function describeNewAccount(
    scope: MedusaContainer,
    { contact, kind }: OpenedPerson,
): Promise<string[]> {
    if (kind !== ActorKind.Guest || contact.email === null) {
        return throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
    await requireFreeEmail(scope, cleanAddress(contact.email));
    await requireMailOn(MessageKind.AccountCreatedSetPassword);
    return [
        `Account voor ${[contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'deze gast'}, met ${contact.email}.`,
        'De klant krijgt een mail om een wachtwoord te kiezen.',
        'Eerdere bestellingen komen er niet vanzelf bij.',
    ];
}

function hasOtherWay({ signInWays }: OpenedPerson): boolean {
    return signInWays.some((way) => way !== SignInWay.Google);
}

async function describeGoogle(
    person: OpenedPerson,
    { withPasswordLink }: Work<typeof CorrectionWork.Google>,
    customerId: string,
): Promise<string[]> {
    if (!person.signInWays.includes(SignInWay.Google)) {
        refuseDone();
    }
    if (!withPasswordLink && !hasOtherWay(person)) {
        refuseField('withPasswordLink');
    }
    if (withPasswordLink) {
        await requirePasswordLink(customerId);
    }
    return [
        'De klant kan daarna niet meer inloggen met Google.',
        ...(withPasswordLink
            ? [
                  `Er gaat een link om een wachtwoord te kiezen naar ${person.contact.email}.`,
              ]
            : []),
    ];
}

async function describeAddress(
    scope: MedusaContainer,
    customerId: string,
    { address, addressId, seen }: Work<typeof CorrectionWork.Address>,
): Promise<string[]> {
    const next = addressLine(address);
    const chosen = address.is_default_shipping
        ? ['Dit wordt het standaardadres.']
        : [];
    if (addressId === null) {
        return [`Nieuw adres: ${next}.`, ...chosen];
    }
    const old = requireSeenAddress(
        await readAddresses(scope, customerId),
        addressId,
        seen,
    );
    return [
        `Oud: ${addressLine(old)}.`,
        `Nieuw: ${next}.`,
        ...chosen,
        'Geplaatste bestellingen houden het oude adres.',
    ];
}

async function describe(
    scope: MedusaContainer,
    customerId: string,
    person: OpenedPerson,
    correction: Correction,
): Promise<string[]> {
    if (correction.work === CorrectionWork.Account) {
        return describeNewAccount(scope, person);
    }
    requireAccount(person);
    switch (correction.work) {
        case CorrectionWork.Details: {
            return describeDetails(person, correction);
        }
        case CorrectionWork.Email: {
            return describeEmail(scope, person, correction);
        }
        case CorrectionWork.Google: {
            return describeGoogle(person, correction, customerId);
        }
        case CorrectionWork.Address: {
            return describeAddress(scope, customerId, correction);
        }
        case CorrectionWork.RemoveAddress: {
            const old = requireSeenAddress(
                await readAddresses(scope, customerId),
                correction.addressId,
                correction.seen,
            );
            return [
                `Dit adres wordt gewist: ${addressLine(old)}.`,
                'Geplaatste bestellingen houden het adres.',
            ];
        }
        case CorrectionWork.PasswordLink: {
            await requirePasswordLink(customerId);
            return [
                `Er gaat een link om een wachtwoord te kiezen naar ${person.contact.email}. De link werkt 24 uur.`,
            ];
        }
        case CorrectionWork.SignOut: {
            return ['De klant wordt op alle apparaten uitgelogd.'];
        }
    }
}

async function readGuest(
    scope: MedusaContainer,
    customerId: string,
): Promise<OpenedPerson & { readonly email: string }> {
    const person = await readPerson(scope, customerId);
    const email = cleanAddress(person.contact.email);
    if (person.kind !== ActorKind.Guest || email === '') {
        return throwProblem(ProblemCode.NotFound, {});
    }
    return { ...person, email };
}

async function runGuestAccount(
    scope: MedusaContainer,
    base: StaffAct & { readonly customerId: string; readonly key: string },
): Promise<string> {
    const { contact, email } = await readGuest(scope, base.customerId);
    return underAddressLocks(scope, [email], async () => {
        await requireFreeEmail(scope, email);
        const { result } = await makeGuestAccount(scope).run({
            input: {
                ...base,
                email,
                firstName: contact.firstName,
                lastName: contact.lastName,
                phone: contact.phone,
            },
        });
        return result;
    });
}

async function runGoogle(
    scope: MedusaContainer,
    base: StaffAct & { readonly customerId: string; readonly key: string },
    account: AccountContact,
    { withPasswordLink }: Work<typeof CorrectionWork.Google>,
): Promise<string> {
    const person = await readPerson(scope, base.customerId);
    if (!withPasswordLink && !hasOtherWay(person)) {
        refuseField('withPasswordLink');
    }
    const identities = await readIdentitiesOf(scope, base.customerId);
    const identityIds = identities
        .filter((identity) => isOfProvider(identity, GOOGLE_PROVIDER))
        .map(({ id }) => id);
    if (identityIds.length === 0) {
        refuseDone();
    }
    const { result } = await disconnectGoogleByStaff(scope).run({
        input: { ...base, account, identityIds, withPasswordLink },
    });
    return result;
}

async function readNames(
    scope: MedusaContainer,
    customerId: string,
): Promise<{ readonly first: string; readonly last: string }> {
    const customer = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, {
            select: ['id', 'first_name', 'last_name'],
        });
    return {
        first: customer.first_name ?? '',
        last: customer.last_name ?? '',
    };
}

async function carryOut(
    scope: MedusaContainer,
    act: StaffAct,
    { correction, customerId, seenEmail }: z.infer<typeof Prepared>,
): Promise<string> {
    const base = { ...act, customerId, key: `correct:${randomUUID()}` };
    if (correction.work === CorrectionWork.Account) {
        return runGuestAccount(scope, base);
    }
    const { email } = await readContact(scope, customerId);
    const emails =
        correction.work === CorrectionWork.Email
            ? [email, correction.email]
            : [email];
    const result = await underAddressLocks(scope, emails, async () => {
        const account = await readContact(scope, customerId);
        if (account.email !== cleanAddress(seenEmail)) {
            throwProblem(ProblemCode.ChangedMeanwhile, {
                at: null,
                person: null,
                start: null,
                state: null,
            });
        }
        switch (correction.work) {
            case CorrectionWork.Details: {
                requireSeenDetails(
                    await readPerson(scope, customerId),
                    correction,
                );
                const { seen: _seen, work: _work, ...details } = correction;
                const { result } = await correctCustomer(scope).run({
                    input: {
                        ...base,
                        ...details,
                        fields: Object.keys(details),
                    },
                });
                return result;
            }
            case CorrectionWork.Email: {
                await requireFreeEmail(scope, correction.email);
                const { result } = await correctEmail(scope).run({
                    input: {
                        ...base,
                        firstName: account.firstName,
                        linkSubjects: await readLinkSubjects(scope, account),
                        newEmail: correction.email,
                        oldEmail: account.email,
                    },
                });
                return result;
            }
            case CorrectionWork.Google: {
                return runGoogle(scope, base, account, correction);
            }
            case CorrectionWork.Address: {
                const { result } = await correctAddress(scope).run({
                    input: {
                        ...base,
                        address: correction.address,
                        addressId: correction.addressId,
                        names: await readNames(scope, customerId),
                        seen: correction.seen,
                    },
                });
                return result;
            }
            case CorrectionWork.RemoveAddress: {
                const { result } = await removeAddress(scope).run({
                    input: {
                        ...base,
                        addressId: correction.addressId,
                        seen: correction.seen,
                    },
                });
                return result;
            }
            case CorrectionWork.PasswordLink: {
                const { result } = await sendPasswordLink(scope).run({
                    input: { ...base, account },
                });
                return result;
            }
            case CorrectionWork.SignOut: {
                const { result } = await signOutEverywhere(scope).run({
                    input: base,
                });
                return result;
            }
        }
    });
    if (correction.work === CorrectionWork.Email) {
        await sendMovedNewsletter(scope, {
            customerId,
            newEmail: correction.email,
            oldEmail: email,
        });
    }
    return result;
}

export function askCorrection(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    correction: Correction,
): Promise<never> {
    const action = StaffAction.CustomerCorrect;
    return logFault(scope, act, { action, subject: customerId }, async () => {
        const person = await readPerson(scope, customerId);
        if (person.customerId !== customerId) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const lines = await describe(scope, customerId, person, correction);
        const content: z.infer<typeof Prepared> = {
            correction,
            customerId,
            seenEmail: person.contact.email,
        };
        return askConfirmation(
            scope,
            act.person,
            action,
            { ...content },
            lines,
            {
                subject: customerId,
            },
        );
    });
}

export interface AskedCorrection {
    readonly addressId?: string;
    readonly works: readonly CorrectionWork[];
}

function isAsked(
    { correction, customerId }: z.infer<typeof Prepared>,
    askedId: string,
    { addressId, works }: AskedCorrection,
): boolean {
    const ofAddress =
        'addressId' in correction
            ? (correction.addressId ?? undefined)
            : undefined;
    return (
        customerId === askedId &&
        works.includes(correction.work) &&
        ofAddress === addressId
    );
}

export async function confirmCorrection(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    asked: AskedCorrection,
    { confirmation }: Confirmed,
): Promise<CorrectedCustomer> {
    const action = StaffAction.CustomerCorrect;
    const content = await useConfirmation(scope, act.person, confirmation, {
        action,
        channel: act.channel,
    });
    return logFault(scope, act, { action, subject: customerId }, async () => {
        const prepared = Prepared.safeParse(content);
        return prepared.success && isAsked(prepared.data, customerId, asked)
            ? { customerId: await carryOut(scope, act, prepared.data) }
            : throwProblem(ProblemCode.NotFound, {});
    });
}

export function startCorrecting<Body extends object>(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    asked: AskedCorrection,
    body: Body | Confirmed,
    toCorrection: (body: Body) => Correction,
): Promise<CorrectedCustomer> {
    return isConfirmed(body)
        ? confirmCorrection(scope, act, customerId, asked, body)
        : askCorrection(scope, act, customerId, toCorrection(body));
}
