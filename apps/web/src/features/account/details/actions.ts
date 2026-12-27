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

import { readAccountOf } from '~/features/account/server/own-account';
import { keepSession } from '~/features/account/server/start-session';
import {
    addAddress,
    askEmailChange,
    changeAddress,
    changePassword,
    disconnectGoogle,
    readAddresses,
    saveDetails,
} from '~/server/shop';

import { checkedDetails, DetailsEntry, isSameEmail } from './schema';

const SentDetails = z.object({ entry: DetailsEntry, owner: Id });

const WRONG_DETAILS: Refusal = {
    code: ProblemCode.DetailsMissing,
    values: { fields: [] },
};

interface SavedDetails {
    readonly emailProblem: Refusal | null;
    readonly newEmail: string | null;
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
): Promise<Refusal | SavedDetails> {
    const parsed = SentDetails.safeParse(sent);
    if (!parsed.success) {
        return WRONG_DETAILS;
    }
    const account = await readAccountOf(parsed.data.owner);
    if (isProblem(account)) {
        return account;
    }
    const checked = checkedDetails(account).safeParse(parsed.data.entry);
    if (!checked.success) {
        return { emailProblem: WRONG_DETAILS, newEmail: null };
    }
    const { currentPassword, displayName, email, firstName, lastName } =
        checked.data;
    const names = { displayName, firstName, lastName };
    const saved = await saveDetails(names);
    if (isProblem(saved)) {
        return saved;
    }
    const address = await saveDefaultAddress(checked.data, names);
    if (address !== null && isProblem(address)) {
        return address;
    }
    if (isSameEmail(email, account.email)) {
        return { emailProblem: null, newEmail: null };
    }
    const asked = await askEmailChange({
        currentPassword: currentPassword || null,
        email,
    });
    return {
        emailProblem: isProblem(asked) ? asked : null,
        newEmail: email,
    };
}

export async function submitPasswordChange(
    entry: ChangePasswordInput,
    owner: Id,
): Promise<Received | Refusal> {
    const input = ChangePasswordInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.WrongPassword, values: {} };
    }
    const account = await readAccountOf(owner);
    if (isProblem(account)) {
        return account;
    }
    const answer = await changePassword(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await keepSession(answer);
    return { received: true };
}

export async function submitGoogleEnd(owner: Id): Promise<Received | Refusal> {
    const account = await readAccountOf(owner);
    return isProblem(account) ? account : disconnectGoogle();
}
