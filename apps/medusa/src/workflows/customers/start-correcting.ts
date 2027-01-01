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
import type { ReleaseResult } from '~/modules/lettermint/service';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';
import { actorOf } from '~/modules/staff/access/log';
import type { StaffAct } from '~/modules/staff/access/log-fault';
import { readSettings } from '~/modules/system/settings/read';
import { type AccountContact, readContact } from '~/workflows/account/contact';
import {
    cleanAddress,
    underAddressLocks,
} from '~/workflows/account/email-address';
import { readLinkSubjects } from '~/workflows/account/email-undo';
import { findCustomerId } from '~/workflows/account/finish-sign-in';
import { GOOGLE_PROVIDER } from '~/workflows/account/move-identities';
import {
    isOfProvider,
    readIdentitiesOf,
} from '~/workflows/account/password-identity';
import { requireSameState, stateOf } from '~/workflows/catalogue/state-of';
import { languageOfPerson } from '~/workflows/messages/language-of';
import { releaseAddress } from '~/workflows/messages/release-address';
import { requireMailOn } from '~/workflows/messages/require-mail';
import { sendMovedNewsletter } from '~/workflows/newsletter/move-newsletter';

import {
    correctAddress,
    readAddresses,
    removeAddress,
    requireSeenAddress,
} from './correct-address';
import {
    correctCustomer,
    correctEmail,
    disconnectGoogleByStaff,
    makeGuestAccount,
    sendPasswordLink,
    signOutEverywhere,
} from './correct-customer';
import {
    Correction,
    CorrectionWork,
    type CustomerAddressInput,
} from './correction-input';
import { type OpenedPerson, readPerson } from './read/person';
import { requirePasswordMail } from './send-password-link';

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

type WorkOfStaff = StaffAct & {
    readonly customerId: string;
    readonly key: string;
};

export interface CorrectedCustomer {
    readonly customerId: string;
    readonly released?: ReleaseResult;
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

function mailLine(
    { blockedAddress, contact }: OpenedPerson,
    promise: string,
): string {
    return blockedAddress === null
        ? promise
        : `Er gaat geen e-mail naar ${contact.email}, want dat adres is geblokkeerd. Geef het adres eerst vrij.`;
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
    { blockedAddress, contact }: OpenedPerson,
    { email }: Work<typeof CorrectionWork.Email>,
): Promise<string[]> {
    if (cleanAddress(contact.email) === email) {
        refuseDone();
    }
    await requireFreeEmail(scope, email);
    const { kinds } = await readSettings(SettingGroup.Messages);
    const isOldAddressTold =
        contact.email !== null &&
        blockedAddress === null &&
        kinds[MessageKind.EmailChanged];
    return [
        ...changedLine('E-mailadres', contact.email ?? '', email),
        'De klant logt daarna in met het nieuwe adres en hetzelfde wachtwoord, en wordt overal uitgelogd.',
        isOldAddressTold
            ? 'Het nieuwe adres telt als niet bevestigd. Het oude adres krijgt een mail.'
            : 'Het nieuwe adres telt als niet bevestigd. Het oude adres krijgt geen mail.',
    ];
}

async function describeNewAccount(
    scope: MedusaContainer,
    person: OpenedPerson,
): Promise<string[]> {
    const { contact, kind } = person;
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
        mailLine(
            person,
            'De klant krijgt een mail om een wachtwoord te kiezen.',
        ),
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
                  mailLine(
                      person,
                      `Er gaat een link om een wachtwoord te kiezen naar ${person.contact.email}.`,
                  ),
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

function requireBlockedEmail({
    blockedAddress,
    contact,
}: OpenedPerson): string {
    return blockedAddress !== null && contact.email !== null
        ? contact.email
        : refuseDone();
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
    if (correction.work === CorrectionWork.ReleaseAddress) {
        return [
            `We mogen weer mailen naar ${requireBlockedEmail(person)}.`,
            'Doe dit alleen als de klant zegt dat het adres weer werkt.',
        ];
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
                mailLine(
                    person,
                    `Er gaat een link om een wachtwoord te kiezen naar ${person.contact.email}. De link werkt 24 uur.`,
                ),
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
    base: WorkOfStaff,
): Promise<string> {
    const { contact, email } = await readGuest(scope, base.customerId);
    return underAddressLocks(scope, [email], async () => {
        await requireFreeEmail(scope, email);
        const { result } = await makeGuestAccount(scope).run({
            input: {
                ...base,
                email,
                firstName: contact.firstName,
                language: await languageOfPerson(scope, {
                    customerId: null,
                    email,
                    phone: contact.phone,
                }),
                lastName: contact.lastName,
                phone: contact.phone,
            },
        });
        return result;
    });
}

async function runGoogle(
    scope: MedusaContainer,
    base: WorkOfStaff,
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

function requireSeenEmail(email: string | null, seen: string | null): void {
    if (cleanAddress(email) !== cleanAddress(seen)) {
        throwProblem(ProblemCode.ChangedMeanwhile, {
            at: null,
            person: null,
            start: null,
            state: null,
        });
    }
}

async function runRelease(
    scope: MedusaContainer,
    { channel, customerId, key, person }: WorkOfStaff,
    seenEmail: string | null,
): Promise<ReleaseResult> {
    const email = requireBlockedEmail(await readPerson(scope, customerId));
    requireSeenEmail(email, seenEmail);
    const { result } = await releaseAddress(scope).run({
        input: {
            action: StaffAction.CustomerCorrect,
            actor: actorOf(person),
            channel,
            email,
            key,
            subject: customerId,
        },
    });
    return result;
}

async function carryOut(
    scope: MedusaContainer,
    act: StaffAct,
    { correction, customerId, seenEmail }: z.infer<typeof Prepared>,
    key: string,
): Promise<CorrectedCustomer> {
    const base = { ...act, customerId, key: `correct:${key}` };
    if (correction.work === CorrectionWork.Account) {
        return { customerId: await runGuestAccount(scope, base) };
    }
    if (correction.work === CorrectionWork.ReleaseAddress) {
        const released = await runRelease(scope, base, seenEmail);
        return { customerId, released };
    }
    const { email } = await readContact(scope, customerId);
    const emails =
        correction.work === CorrectionWork.Email
            ? [email, correction.email]
            : [email];
    const result = await underAddressLocks(scope, emails, async () => {
        const account = await readContact(scope, customerId);
        requireSeenEmail(account.email, seenEmail);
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
                        language: await languageOfPerson(scope, account),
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
    return { customerId: result };
}

async function planWork(
    scope: MedusaContainer,
    customerId: string,
    correction: Correction,
) {
    const person = await readPerson(scope, customerId);
    if (person.customerId !== customerId) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const content: z.infer<typeof Prepared> = {
        correction,
        customerId,
        seenEmail: person.contact.email,
    };
    return {
        content,
        lines: await describe(scope, customerId, person, correction),
    };
}

export function startCorrecting(
    scope: MedusaContainer,
    act: StaffAct,
    customerId: string,
    body: Confirmed | Correction,
): Promise<CorrectedCustomer> {
    return askOrRun(scope, act, body, {
        action: StaffAction.CustomerCorrect,
        ask: (correction) => planWork(scope, customerId, correction),
        content: Prepared.extend({ customerId: z.literal(customerId) }),
        run: (prepared, key) => carryOut(scope, act, prepared, key),
        subject: customerId,
    });
}
