'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { DetailsInput } from '@minomarkt/shared/shapes/account';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import { ChangePasswordInput } from '@minomarkt/shared/shapes/sign-in';
import * as z from 'zod';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { AddressResult } from '~/features/account/addresses/answers';
import { keepSession } from '~/features/account/server/start-session';
import {
    addAddress,
    askEmailChange,
    changeAddress,
    changePassword,
    disconnectGoogle,
    readAccount,
    readAddresses,
    saveDetails,
} from '~/server/shop';

import {
    checkedDetails,
    DetailsEntry,
    type DetailsField,
    isSameEmail,
    PASSWORD_FOR_EMAIL,
} from './schema';

const NO_CONFIRMATION =
    'We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw.';

export type DetailsFaults = Partial<Readonly<Record<DetailsField, string>>>;

export type DetailsAnswer =
    | { readonly newEmail: string | null; readonly result: 'done' }
    | { readonly result: 'faults'; readonly texts: DetailsFaults }
    | { readonly result: 'refused'; readonly text: string }
    | { readonly result: 'other-customer' | 'signed-out' };

const SentDetails = z.object({ entry: DetailsEntry, owner: Id });

function refused(text: string = GENERAL_FAULT): DetailsAnswer {
    return { result: AddressResult.Refused, text };
}

function answerOfRefusal(problem: Refusal): DetailsAnswer {
    return problem.code === ProblemCode.NotAllowed
        ? { result: AddressResult.SignedOut }
        : refused();
}

function faultsOf(error: z.ZodError): DetailsFaults {
    const texts: Partial<Record<DetailsField, string>> = {};
    for (const { message, path } of error.issues) {
        const field = DetailsEntry.keyof().safeParse(path[0]);
        if (field.success) {
            texts[field.data] ??= message;
        }
    }
    return texts;
}

function answerAboutEmail(problem: Refusal): DetailsAnswer {
    const text = accountProblemText(problem, AccountMoment.EmailChange);
    switch (problem.code) {
        case ProblemCode.NotAllowed: {
            return { result: AddressResult.SignedOut };
        }
        case ProblemCode.DetailsMissing: {
            return {
                result: AddressResult.Faults,
                texts: { currentPassword: PASSWORD_FOR_EMAIL },
            };
        }
        case ProblemCode.InvalidEmail: {
            return {
                result: AddressResult.Faults,
                texts: { email: 'Vul een geldig e-mailadres in.' },
            };
        }
        case ProblemCode.AddressInUse: {
            return {
                result: AddressResult.Faults,
                texts: { email: text ?? NO_CONFIRMATION },
            };
        }
        case ProblemCode.WrongPassword: {
            return {
                result: AddressResult.Faults,
                texts: { currentPassword: text ?? PASSWORD_FOR_EMAIL },
            };
        }
        default: {
            return refused(text ?? NO_CONFIRMATION);
        }
    }
}

async function saveDefaultAddress(
    { address_1, address_2, city, company, phone, postal_code }: DetailsEntry,
    { firstName, lastName }: DetailsInput,
): Promise<object | Refusal | null> {
    const parts = {
        address_1,
        address_2,
        city,
        company,
        phone,
        postal_code,
    };
    if (Object.values(parts).every((part) => part === '')) {
        return null;
    }
    const known = await readAddresses();
    if (isProblem(known)) {
        return known;
    }
    const stored = known.addresses.find(
        ({ is_default_shipping: isDefault }) => isDefault,
    );
    return stored
        ? changeAddress(stored.id, parts)
        : addAddress({
              ...parts,
              address_name: '',
              country_code: 'nl',
              first_name: firstName,
              is_default_shipping: true,
              last_name: lastName,
          });
}

export async function submitDetails(
    sent: z.infer<typeof SentDetails>,
): Promise<DetailsAnswer> {
    const parsed = SentDetails.safeParse(sent);
    if (!parsed.success) {
        return refused();
    }
    const account = await readAccount();
    if (isProblem(account)) {
        return answerOfRefusal(account);
    }
    if (account.customerId !== parsed.data.owner) {
        return { result: AddressResult.OtherCustomer };
    }
    const checked = checkedDetails(account).safeParse(parsed.data.entry);
    if (!checked.success) {
        return {
            result: AddressResult.Faults,
            texts: faultsOf(checked.error),
        };
    }
    const { currentPassword, displayName, email, firstName, lastName } =
        checked.data;
    const names = { displayName, firstName, lastName };
    const newEmail = isSameEmail(email, account.email) ? null : email;
    const saved = await saveDetails(names);
    if (isProblem(saved)) {
        return answerOfRefusal(saved);
    }
    const address = await saveDefaultAddress(checked.data, names);
    if (address !== null && isProblem(address)) {
        return answerOfRefusal(address);
    }
    if (newEmail !== null) {
        const asked = await askEmailChange({
            currentPassword: currentPassword || null,
            email: newEmail,
        });
        if (isProblem(asked)) {
            return answerAboutEmail(asked);
        }
    }
    return { newEmail, result: AddressResult.Done };
}

const NOBODY = {
    at: null,
    person: null,
    start: null,
    state: null,
} as const;

async function requireOwner(owner: Id): Promise<Refusal | null> {
    const account = await readAccount();
    if (isProblem(account)) {
        return account;
    }
    return account.customerId === owner
        ? null
        : { code: ProblemCode.ChangedMeanwhile, values: NOBODY };
}

export async function submitPasswordChange(
    entry: ChangePasswordInput,
    owner: Id,
): Promise<Received | Refusal> {
    const input = ChangePasswordInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.WrongPassword, values: {} };
    }
    const problem = await requireOwner(owner);
    if (problem !== null) {
        return problem;
    }
    const answer = await changePassword(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await keepSession(answer);
    return { received: true };
}

export async function submitGoogleEnd(owner: Id): Promise<Received | Refusal> {
    return (await requireOwner(owner)) ?? disconnectGoogle();
}
